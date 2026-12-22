import os from 'node:os';
import { deadline } from './process.js';
import { check, str, id, bounded, clean } from './security.js';
import { task as defineTask, terminal, promptFor, parseAnswer } from './workflow.js';
import { workspace, contextFiles, applyFiles, integrate, inspect, snapshot } from './git.js';
import { testChanges, runSuite, suiteKey } from './quality.js';
import { evidence } from './migration.js';

const iso = () => new Date().toISOString();
const scope = (t) => ({ project: t.project, session: t.session, task: t.id });
const running = ['assigned', 'running', 'review', 'correcting', 'integrating', 'testing'];
const open = (t) => !terminal.includes(t.status);
const persist = (t) => ['tasks', t];
const sess = (s) => ['sessions', s];

export class Orchestrator {
  constructor(store, agents, config) {
    this.db = store;
    this.agents = agents;
    this.cfg = config;
    this.active = new Map();
    this.closed = false;
    this.stopped = !!store.get('system', 'stop')?.on;
    store.on('fault', () => {
      this.stopped = true;
      for (const job of this.active.values()) job.ctrl.abort(new Error('Speicherfehler'));
    });
  }
  get settings() {
    return this.db.need('settings', 'global');
  }
  get sources() {
    return this.db.list('migrations').map((x) => x.source);
  }
  restore() {
    const pending = new Map();
    let after = 0;
    while (after < this.db.seq) {
      for (const row of this.db.events({ after, asc: true }, 100)) {
        after = row.seq;
        if (!['COMMAND_STARTED', 'COMMAND_COMPLETED', 'COMMAND_FAILED'].includes(row.type)) continue;
        const { pid } = this.db.event(after).payload;
        if (!pid) continue;
        if (row.type === 'COMMAND_STARTED') pending.set(pid, row.task);
        else pending.delete(pid);
      }
    }
    for (const [pid, task] of pending) {
      let exists = true;
      try {
        process.kill(pid, 0);
      } catch (error) {
        exists = error.code !== 'ESRCH';
      }
      this.db.log(
        'PROCESS_WARNING',
        'Unterbrochener Prozess · Identität unbestätigt',
        { task },
        { pid, exists, action: 'Keine fremde PID beenden. Vor Fortsetzung prüfen.' }
      );
    }
    for (const s of this.db.list('sessions').filter((x) => x.status === 'running'))
      this.sessionState(s, 'paused', 'Neustart · Fortsetzung bestätigen');
    for (const t of this.db
      .list('tasks')
      .filter((x) => running.includes(x.status) || x.status === 'queued')) {
      this.save(
        { ...t, status: 'paused', reason: 'Neustart · Prozess und Arbeitsstand prüfen' },
        'TASK_PAUSED',
        'Unterbrechung erkannt'
      );
    }
    this.timer = setInterval(() => this.pump(), 700);
    this.timer.unref();
  }
  save(t, type, title, detail = {}) {
    this.db.log(type, title, scope(t), { status: t.status, ...detail }, [persist(t)]);
    return t;
  }
  project(id) {
    const p = this.db.need('projects', id);
    check(!p.archived && !p.unavailable, 'Projekt nicht verfügbar');
    return p;
  }
  create(input, session) {
    check(input.kind !== 'planning', 'Planung über eine Sitzung starten');
    const p = this.project(input.project);
    const t = defineTask(input, p, this.settings, session);
    for (const dep of t.depends) check(this.db.need('tasks', dep).project === p.id, 'Fremde Abhängigkeit');
    return this.save(t, 'TASK_CREATED', t.title, { task: t });
  }
  start(input) {
    check(!this.stopped, 'Not-Aus aktiv');
    check(['auto', 'low', 'medium', 'high'].includes(input.effort || 'auto') && input.kind !== 'planning');
    const p = this.project(input.project);
    const s = {
      id: id('run'),
      project: p.id,
      goal: str(input.goal, 16000),
      lead: input.lead || p.lead || this.settings.lead,
      created: iso(),
      minutes: bounded(input.minutes, 1, 480),
      autonomy: bounded(input.autonomy ?? p.autonomy ?? this.settings.autonomy, 1, 3),
      status: 'running',
      kind: input.kind || 'analysis',
      files: input.files || [],
      checks: input.checks || [],
      context: input.context || [],
      criteria: input.criteria || '',
      agent: input.agent || '',
      reviewer: input.reviewer || '',
      effort: input.effort || 'auto',
      migration: input.migration || '',
    };
    s.localOnly = !!(p.localOnly || input.localOnly);
    if (s.migration) {
      check(
        this.db.need('migrations', s.migration).project === p.id && s.kind === 'analysis',
        'Migration nur als Analyse'
      );
      s.inventory = evidence(this.db, s.migration);
    }
    defineTask({ ...s }, p, this.settings, s);
    s.until = Date.now() + s.minutes * 60000;
    const plan = defineTask(
      { kind: 'planning', title: 'Auftragsplanung', goal: s.goal, criteria: s.criteria, context: s.context },
      p,
      this.settings,
      s
    );
    plan.status = 'queued';
    this.db.log('SESSION_STARTED', 'Sitzung gestartet', { project: p.id, session: s.id }, { session: s }, [
      sess(s),
      persist(plan),
    ]);
    this.db.log('TASK_CREATED', plan.title, scope(plan), { plan });
    this.pump();
    return s;
  }
  sessionState(s, status, reason) {
    const end = ['completed', 'cancelled', 'expired', 'blocked'].includes(status);
    const next = { ...s, status, reason, ended: end ? iso() : null };
    const type =
      { running: 'RESUMED', paused: 'PAUSED', completed: 'COMPLETED', blocked: 'BLOCKED' }[status] ||
      'ABORTED';
    this.db.log('SESSION_' + type, reason, { project: s.project, session: s.id }, { session: next }, [
      sess(next),
    ]);
    return next;
  }
  sessionAction(id, action, lead, minutes) {
    const s = this.db.need('sessions', id);
    check(['running', 'paused', 'blocked'].includes(s.status), 'Sitzung ist beendet');
    const jobs = this.db.list('tasks').filter((t) => t.session === id);
    if (action === 'resume') {
      check(
        !this.stopped && s.status !== 'running' && !jobs.some((t) => this.active.has(t.id)),
        'Sitzung gesperrt oder Prozess beendet sich noch'
      );
      if (lead) {
        const a = this.db.need('agents', lead);
        check(a.roles.includes('lead') && (!s.localOnly || a.adapter === 'ollama'), 'Leitung nicht zulässig');
        if (s.lead !== lead) {
          s.lead = lead;
          s.leadUsed = null;
        }
      }
      if (minutes) {
        s.minutes = bounded(minutes, 1, 480);
        s.until = Date.now() + s.minutes * 60000;
      }
      check(s.until > Date.now(), 'Neues Zeitbudget erforderlich');
      for (const t of jobs.filter((t) => ['paused', 'planned', 'blocked', 'failed'].includes(t.status))) {
        if (minutes) t.until = null;
        if (['blocked', 'failed'].includes(t.status)) {
          t.status = 'paused';
          t.sessionPause = false;
        }
        this.save(t, 'TASK_UPDATED', 'Sitzungsfreigabe geprüft', { until: s.until });
      }
      this.sessionState(s, 'running', minutes ? 'Neues Zeitbudget freigegeben' : 'Sitzung fortgesetzt');
      for (const t of jobs.filter((t) => t.status === 'paused' && t.sessionPause && !this.active.has(t.id)))
        this.queue(t.id);
    } else {
      check(['pause', 'cancel'].includes(action));
      this.sessionState(
        s,
        action === 'pause' ? 'paused' : 'cancelled',
        action === 'pause' ? 'Sitzung pausiert' : 'Sitzung beendet'
      );
      for (const t of jobs.filter(open)) this.stop(t.id, action === 'pause', 'Sitzung angehalten', true);
    }
  }
  queue(id) {
    check(!this.stopped && !this.closed, 'Ausführung gesperrt');
    const t = this.db.need('tasks', id);
    this.project(t.project);
    check(
      !this.active.has(id) && ['planned', 'paused', 'failed', 'blocked'].includes(t.status),
      'Aufgabe nicht startbar'
    );
    if (t.session) {
      const s = this.db.need('sessions', t.session);
      check(
        s.status === 'running' && s.until > Date.now(),
        'Sitzung zuerst fortsetzen oder neues Zeitbudget planen'
      );
    }
    if (t.autonomy === 0) check(t.agent && t.reviewer, 'Manuell erfordert Agent und Reviewer');
    check(!t.until || t.until > Date.now(), 'Aufgabenbudget abgelaufen. Neue Aufgabe erforderlich.');
    this.save(
      { ...t, status: 'queued', reason: null, sessionPause: false },
      'APPROVAL',
      'Ausführung freigegeben'
    );
    this.pump();
  }
  edit(id, input) {
    const t = this.db.need('tasks', id);
    check(
      !this.active.has(id) && ['planned', 'blocked', 'failed', 'paused'].includes(t.status),
      'Aufgabe zuerst pausieren'
    );
    const data = { ...t };
    for (const key of [
      'title',
      'goal',
      'criteria',
      'priority',
      'agent',
      'model',
      'reviewer',
      'effort',
      'maxCorrections',
      'autonomy',
      'minutes',
    ])
      if (input[key] !== undefined) data[key] = input[key];
    const valid = defineTask(data, this.project(t.project), this.settings);
    this.save(
      {
        ...t,
        ...valid,
        id: t.id,
        session: t.session,
        created: t.created,
        status: 'planned',
        attempts: t.attempts,
        corrections: t.corrections,
        reason: null,
        review: null,
        reviewPending: false,
        until: input.minutes != null ? null : t.until,
      },
      'TASK_UPDATED',
      'Auftrag geändert',
      { input }
    );
  }
  stop(id, pause = false, reason = 'Manuell angehalten', sessionPause = false) {
    const t = this.db.need('tasks', id);
    if (!open(t) && !(t.status === 'blocked' && !pause)) return;
    this.save(
      {
        ...t,
        status: pause ? 'paused' : 'cancelled',
        reason,
        sessionPause: sessionPause && t.status !== 'planned' && t.status !== 'paused',
      },
      pause ? 'TASK_PAUSED' : 'TASK_CANCELLED',
      reason
    );
    this.active.get(id)?.ctrl.abort(new Error(reason));
  }
  emergency(on) {
    this.stopped = on;
    this.db.log(on ? 'EMERGENCY_STOP' : 'APPROVAL', on ? 'Globaler Not-Aus' : 'Not-Aus entriegelt', {}, {}, [
      ['system', { id: 'stop', on }],
    ]);
    if (on) this.pauseAll('Not-Aus');
  }
  pauseAll(reason) {
    for (const s of this.db.list('sessions').filter((s) => s.status === 'running'))
      this.sessionState(s, 'paused', reason);
    for (const t of this.db.list('tasks').filter((x) => running.includes(x.status) || x.status === 'queued'))
      this.stop(t.id, true, reason, !!t.session);
  }
  async shutdown() {
    this.closed = true;
    clearInterval(this.timer);
    if (!this.db.failed) this.pauseAll('Server wird beendet');
    await Promise.allSettled([...this.active.values()].map((j) => j.done));
  }
  pump() {
    if (this.closed || this.stopped || this.pumping || this.db.failed) return;
    this.pumping = true;
    try {
      const jobs = this.db.list('tasks');
      for (const s of this.db.list('sessions').filter((x) => x.status === 'running')) {
        const set = jobs.filter((t) => t.session === s.id);
        if (s.until <= Date.now()) {
          this.sessionState(s, 'paused', 'Zeitbudget abgelaufen');
          for (const t of set.filter(open)) this.stop(t.id, true, 'Zeitbudget abgelaufen');
        } else if (set.length && !set.some(open)) {
          const ok = set.every((t) => ['completed', 'reviewed', 'integrated'].includes(t.status));
          this.sessionState(
            s,
            ok ? 'completed' : 'blocked',
            ok ? 'Sitzung abgeschlossen' : 'Sitzung benötigt eine Entscheidung'
          );
        }
      }
      if (this.agents.probing) return;
      for (const job of jobs.filter((t) => t.status === 'queued').sort((a, b) => b.priority - a.priority)) {
        if (this.active.size >= this.settings.parallel) break;
        if (this.active.has(job.id) || this.db.get('tasks', job.id).status !== 'queued') continue;
        const deps = job.depends.map((k) => this.db.need('tasks', k));
        if (deps.some((d) => ['cancelled', 'blocked', 'failed'].includes(d.status))) {
          this.save(
            { ...job, status: 'blocked', reason: 'Abhängigkeit blockiert' },
            'TASK_BLOCKED',
            'Abhängigkeit blockiert'
          );
          continue;
        }
        if (deps.some((d) => !['completed', 'integrated'].includes(d.status))) continue;
        if (
          [...this.active.values()].some(
            (j) => j.project === job.project && job.files.some((f) => j.files.includes(f.toLowerCase()))
          )
        )
          continue;
        if (job.session && this.db.need('sessions', job.session).status !== 'running') continue;
        this.launch(job);
      }
    } finally {
      this.pumping = false;
    }
  }
  launch(t) {
    const ctrl = new AbortController();
    const until = Math.min(
      t.until || Date.now() + t.minutes * 60000,
      t.session ? this.db.need('sessions', t.session).until : Infinity
    );
    const life = deadline(ctrl.signal, Math.max(1, until - Date.now()));
    const job = { ctrl, project: t.project, files: t.files.map((f) => f.toLowerCase()) };
    this.active.set(t.id, job);
    job.done = this.execute({ ...t, until }, life.signal)
      .catch((e) => {
        if (ctrl.signal.aborted || this.db.failed) return;
        const current = this.db.need('tasks', t.id);
        this.save(
          { ...current, status: 'blocked', ended: iso(), reason: clean(e.message) },
          'TASK_BLOCKED',
          'Auftrag blockiert',
          { error: e.message }
        );
      })
      .finally(() => {
        life.close();
        this.active.delete(t.id);
      });
  }
  context(t, signal) {
    return {
      signal,
      sources: this.sources,
      log: (type, title, payload) => this.db.log(type, title, scope(t), payload),
    };
  }
  async ask(role, t, p, s, details, signal) {
    const exclude = [];
    let attempts = 0;
    for (;;) {
      signal.throwIfAborted();
      check(os.freemem() > this.settings.minRAM * 1e9, 'RAM-Reserve unterschritten');
      const pick = this.agents.select(role, t, p, s, exclude);
      if (!pick) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      const { agent: a, model, effort } = pick;
      const meta = {
        ...scope(t),
        agent: a.id,
        model: model.id || null,
        sender: a.id,
        recipient: role === 'lead' ? 'core' : s?.leadUsed || s?.lead || p.lead || this.settings.lead,
      };
      if (role === 'lead' && a.id !== s.lead)
        this.db.log('FALLBACK_ACTIVATED', 'Leitung durch ' + a.name, meta, {
          requested: s.lead,
          actual: a.id,
        });
      const log = (type, title, payload) => this.db.log(type, title, meta, payload);
      const notes = this.db.list('memory').filter((n) => n.project === p.id && n.pinned);
      const messages = this.db
        .list('messages')
        .filter(
          (m) =>
            (!m.task || m.task === t.id) &&
            (!m.project || m.project === p.id) &&
            (!m.agent || m.agent === a.id)
        );
      const { prompt, schema } = promptFor(role, t, a, {
        rules: p.rules,
        inventar: s?.inventory,
        notes,
        messages: messages.slice(-20),
        ...details,
      });
      check(
        prompt.length <= this.settings.context * 3,
        'Kontext zu groß. Auswahl verkleinern oder Kontext erhöhen.'
      );
      this.agents.active.set(a.id, t.id);
      const identity = { id: a.id, adapter: a.adapter, model: model.id, digest: model.digest, effort };
      if (role === 'worker') t.worker = identity;
      if (role === 'review') {
        t.reviewing = identity;
        log('REVIEW_STARTED', 'Review durch ' + a.name, { identity });
      }
      t.current = identity;
      const started = Date.now();
      try {
        this.db.log('TASK_ASSIGNED', a.name + ' übernimmt ' + role, meta, { role }, [persist(t)]);
        this.db.log(
          'AGENT_MESSAGE',
          'Auftrag an ' + a.name,
          { ...meta, sender: meta.recipient, recipient: a.id },
          { prompt, schema, role, effort }
        );
        const raw = await this.agents.registry[a.adapter].invoke({
          model,
          prompt,
          settings: this.settings,
          signal,
          log,
          schema,
          effort,
        });
        log('AGENT_RESPONSE', a.name + ' hat geantwortet', { raw, duration: Date.now() - started });
        signal.throwIfAborted();
        return { ...parseAnswer(raw, role, t), agent: a.id };
      } catch (e) {
        signal.throwIfAborted();
        log(/quota|rate limit|429/i.test(e.message) ? 'QUOTA_REACHED' : 'AGENT_ERROR', a.name + ' · Fehler', {
          error: e.message,
        });
        if (
          attempts++ >= this.settings.maxRetries ||
          (role === 'worker' && t.agent) ||
          (role === 'review' && t.reviewer)
        )
          throw e;
        exclude.push(a.id);
        log('FALLBACK_ACTIVATED', 'Alternative Zuweisung angefordert', { exclude });
      } finally {
        this.agents.active.delete(a.id);
      }
    }
  }
  async execute(t, signal) {
    const p = this.project(t.project),
      s = t.session ? this.db.need('sessions', t.session) : null;
    const ctx = this.context(t, signal);
    t.status = 'running';
    t.started ??= iso();
    t.attempts++;
    t.ended = null;
    this.save(t, 'TASK_STARTED', t.title);
    const info = await inspect(p.root, { trusted: p.trusted, signal });
    signal.throwIfAborted();
    check(!p.remote || info.remote === p.remote, 'Unerwartetes Repository');
    this.db.log('PROJECT_ANALYZED', 'Git-Stand geprüft', scope(t), info, [
      ['projects', { ...this.db.need('projects', p.id), ...info }],
    ]);
    if (t.kind === 'planning') {
      const input = {
        project: { branch: info.branch, dirty: info.dirty },
        files: contextFiles(p, t),
        allowedTargets: s.files,
      };
      const plan = await this.ask('lead', t, p, s, input, signal);
      signal.throwIfAborted();
      if (s.kind === 'implementation')
        check(plan.tasks.length === 1, 'Schreibaufträge benötigen genau ein Paket je Dateifreigabe');
      const jobs = plan.tasks.map((x) => {
        const job = defineTask(
          {
            title: x.title,
            goal: x.goal + '\nUrsprünglicher Auftrag: ' + s.goal,
            criteria: x.criteria + '\n' + s.criteria,
            project: p.id,
            kind: s.kind,
            files: s.files,
            context: s.context,
            checks: s.checks,
            agent: s.agent,
            reviewer: s.reviewer,
          },
          p,
          this.settings,
          s
        );
        if (s.autonomy === 3) job.status = 'queued';
        return job;
      });
      Object.assign(t, { status: 'completed', ended: iso(), result: plan.tasks, worker: t.current });
      this.db.log('PLAN_CREATED', jobs.length + ' Arbeitspakete geplant', scope(t), { jobs }, [
        persist(t),
        sess({ ...s, leadUsed: plan.agent }),
        ...jobs.map(persist),
      ]);
      for (const j of jobs) this.db.log('TASK_CREATED', j.title, scope(j), { job: j });
      return;
    }
    if (t.kind === 'implementation') {
      t.tree = await workspace(this.cfg, p, t, ctx);
      signal.throwIfAborted();
      this.save(t, 'TASK_ACCEPTED', 'Arbeitsbereich reserviert');
    }
    for (;;) {
      signal.throwIfAborted();
      let reviewDiff;
      if (t.reviewPending) {
        if (t.tree) {
          const current = await snapshot(t, ctx);
          check(current.tree === t.snapshot.tree, 'Arbeitsstand vor erneutem Review geändert');
          reviewDiff = current.diff;
        }
        ctx.log('TASK_RESUMED', 'Review wird am gespeicherten Ergebnis fortgesetzt');
      } else {
        const files = contextFiles(p, t);
        for (const [file, s] of Object.entries(files))
          if (s != null) ctx.log('FILE_READ', file, { bytes: Buffer.byteLength(s) });
        const output = await this.ask('worker', t, p, s, { files, correction: t.feedback }, signal);
        signal.throwIfAborted();
        t.result = output.result;
        if (t.tree) {
          const { diff, ...proof } = await applyFiles(p, t, output.files, ctx);
          signal.throwIfAborted();
          t.snapshot = proof;
          reviewDiff = diff;
          ctx.log('DIFF_CREATED', 'Änderung zur Prüfung', { diff, ...proof });
          t.tests = await testChanges(t, p, ctx);
        }
        signal.throwIfAborted();
        if (t.corrections) ctx.log('CORRECTION_COMPLETED', 'Korrektur abgegeben', { round: t.corrections });
      }
      t.reviewPending = true;
      t.status = 'review';
      this.save(t, 'REVIEW_REQUESTED', 'Unabhängige Prüfung angefordert');
      const review = await this.ask(
        'review',
        t,
        p,
        s,
        { files: contextFiles(p, t), diff: reviewDiff, result: t.result, tests: t.tests },
        signal
      );
      signal.throwIfAborted();
      t.review = review;
      t.reviewPending = false;
      const ok = review.approved && (!t.tree || t.tests.ok);
      if (!ok) t.feedback = { findings: review.findings, tests: t.tests };
      this.db.log(
        'REVIEW_RESULT',
        ok ? 'Ergebnis akzeptiert' : 'Nacharbeit erforderlich',
        { ...scope(t), agent: review.agent, sender: review.agent, recipient: t.worker.id },
        { review, tests: t.tests },
        [persist(t)]
      );
      if (ok) {
        this.save(
          { ...t, status: t.tree ? 'reviewed' : 'completed', ended: iso(), reason: null },
          'TASK_COMPLETED',
          t.tree ? 'Geprüft · Integration offen' : 'Aufgabe abgeschlossen'
        );
        break;
      }
      check(t.corrections < t.maxCorrections, 'Korrekturlimit erreicht');
      t.corrections++;
      t.status = 'correcting';
      this.save(t, 'CORRECTION_REQUESTED', 'Korrektur ' + t.corrections, t.feedback);
      if (t.autonomy < 2) {
        this.save(
          { ...t, status: 'paused', reason: 'Korrektur freigeben' },
          'TASK_PAUSED',
          'Korrektur freigeben'
        );
        break;
      }
    }
  }
  async testProject(id, digest) {
    const t = this.db.need('tasks', id);
    check(
      !this.stopped &&
        !this.closed &&
        t.status === 'reviewed' &&
        t.snapshot.digest === digest &&
        !this.active.has(id),
      'Geprüften Stand zuerst bestätigen'
    );
    const p = this.project(t.project);
    check(!p.readOnly, 'Projekt gesperrt');
    const ctrl = new AbortController();
    const ctx = this.context(t, ctrl.signal);
    const job = { ctrl, project: p.id, files: t.files.map((f) => f.toLowerCase()) };
    this.save({ ...t, status: 'testing' }, 'APPROVAL', 'Testlauf für geprüften Stand freigegeben', {
      digest,
      files: p.nodeTests,
    });
    this.active.set(id, job);
    job.done = runSuite(t, p, ctx)
      .then((suite) => {
        ctrl.signal.throwIfAborted();
        const feedback = suite.ok
          ? null
          : { findings: 'Projektprüfung fehlgeschlagen', output: suite.output };
        if (!suite.ok) this.reopenSession(t);
        return this.save(
          {
            ...t,
            suite,
            feedback,
            status: suite.ok ? 'reviewed' : 'paused',
            reason: suite.ok ? null : feedback.findings,
          },
          suite.ok ? 'TASK_COMPLETED' : 'TASK_PAUSED',
          suite.ok ? 'Projektprüfungen erfolgreich' : 'Test fehlgeschlagen. Korrektur freigeben.',
          suite
        );
      })
      .catch((e) => {
        if (!ctrl.signal.aborted && !this.db.failed)
          this.save({ ...t, suite: null, reason: e.message }, 'TEST_FAILED', 'Projektprüfung unterbrochen', {
            error: e.message,
          });
        throw e;
      })
      .finally(() => this.active.delete(id));
    return job.done;
  }
  reopenSession(t) {
    if (!t.session) return;
    const s = this.db.need('sessions', t.session);
    if (s.status === 'completed') this.sessionState(s, 'paused', 'Weitere Korrektur erforderlich');
  }
  async integrate(id) {
    const t = this.db.need('tasks', id);
    check(!this.stopped && t.status === 'reviewed' && !this.active.has(id), 'Integration gesperrt');
    const p = this.project(t.project);
    if (p.nodeTests?.length)
      check(
        t.suite?.ok && t.suite.key === suiteKey(t, p),
        'Manuell freigegebene Projektprüfungen erforderlich'
      );
    const ctrl = new AbortController();
    const ctx = this.context(t, ctrl.signal);
    this.save({ ...t, status: 'integrating' }, 'MERGE_STARTED', 'Manuelle Integration');
    const job = { ctrl, project: p.id, files: t.files.map((f) => f.toLowerCase()) };
    this.active.set(t.id, job);
    job.done = integrate(this.cfg, p, t, ctx)
      .then((commit) => {
        this.save({ ...t, status: 'integrated', commit }, 'MERGE_COMPLETED', 'Lokal integriert', { commit });
        return commit;
      })
      .catch((e) => {
        this.save({ ...t, reason: e.message }, 'MERGE_CONFLICT', 'Integration nicht möglich', {
          error: e.message,
        });
        throw e;
      })
      .finally(() => this.active.delete(id));
    return job.done;
  }
}
