import fs from 'node:fs';
import path from 'node:path';
import { defaults } from './config.js';
import { Store } from './store.js';
import { Orchestrator } from './orchestrator.js';
import { Agents, profile } from './agents.js';
import { adapters } from './adapters.js';
import { Monitor, statistics } from './monitor.js';
import { registerProfiles, inventory, addMigration } from './migration.js';
import { inspect, protectRoot, provision } from './git.js';
import { check, str, id, bounded } from './security.js';
import { workflow } from './workflow.js';
import { suiteFiles } from './quality.js';
import { tools, callTool } from './mcp.js';

function settings(x, old, db) {
  const next = { ...old };
  for (const [k, min, max] of [
    ['parallel', 1, 5],
    ['timeout', 10, 3600],
    ['sessionMinutes', 1, 480],
    ['maxRetries', 0, 3],
    ['corrections', 0, 5],
    ['context', 2048, 32768],
    ['minRAM', 1, 32],
    ['maxTokens', 128, 8192],
    ['autonomy', 0, 3],
  ])
    if (k in x) next[k] = bounded(x[k], min, max);
  if ('temperature' in x) {
    const n = Number(x.temperature);
    check(n >= 0 && n <= 1);
    next.temperature = n;
  }
  if ('keepAlive' in x) {
    check(['0', '1m', '2m', '5m', '10m'].includes(String(x.keepAlive)));
    next.keepAlive = x.keepAlive === '0' ? 0 : x.keepAlive;
  }
  for (const key of ['lead', 'fallback'])
    if (key in x) {
      check(db.need('agents', x[key]).roles.includes('lead'), 'Profil hat keine Leitungsrolle');
      next[key] = x[key];
    }
  if ('notify' in x) next.notify = !!x.notify;
  if (x.intensity)
    for (const key of Object.keys(next.intensity))
      if (key in x.intensity) {
        check(['low', 'medium', 'high'].includes(x.intensity[key]));
        next.intensity[key] = x.intensity[key];
      }
  return next;
}
export class Core {
  constructor(cfg) {
    this.cfg = cfg;
    fs.mkdirSync(cfg.data, { recursive: true });
    this.db = new Store(cfg.data);
    this.registry = adapters(cfg);
    this.agents = new Agents(this.db, this.registry);
    this.monitor = new Monitor(cfg.data);
    this.engine = new Orchestrator(this.db, this.agents, cfg);
    this.other = new Map();
    this.db.on('fault', () => {
      for (const entry of this.other.values()) entry.ctrl.abort();
    });
  }
  async init({ probe = true } = {}) {
    const db = this.db;
    if (!db.get('settings', 'global'))
      db.log('CONFIG_CHANGED', 'Standardprofil eingerichtet', {}, defaults, [
        ['settings', { ...defaults, id: 'global' }],
      ]);
    this.agents.seed();
    this.engine.restore();
    await registerProfiles(db, this.cfg);
    db.log('SYSTEM_STARTED', 'NEXUS gestartet', {}, { node: process.version });
    if (probe) this.agents.refresh().catch((e) => console.error(e.message));
    const sample = () => this.monitor.sample().catch(() => {});
    sample();
    this.monitorTimer = setInterval(sample, 10000);
    this.monitorTimer.unref();
    return this;
  }
  state() {
    const db = this.db;
    const {
      host,
      port,
      ollama,
      allowedOllama,
      ollamaGPU,
      protectedBranches,
      readOnlyRoots,
      data,
      allowSubscriptionCLI,
    } = this.cfg;
    const all = Object.fromEntries(
      ['projects', 'migrations', 'tasks', 'sessions', 'workflows', 'memory', 'messages', 'themes'].map(
        (k) => [k, db.list(k)]
      )
    );
    return {
      ...all,
      settings: this.engine.settings,
      config: {
        host,
        port,
        ollama,
        allowedOllama,
        ollamaGPU,
        protectedBranches,
        readOnlyRoots,
        data,
        allowSubscriptionCLI,
      },
      user: this.cfg.user,
      workspace: this.cfg.workspace,
      health: this.agents.health,
      agents: this.agents.profiles(),
      checking: !!this.agents.probing,
      stopped: this.engine.stopped,
      seq: db.seq,
      resources: this.monitor.current(),
      stats: statistics(all.tasks),
      models: db.metrics(),
      fault: db.failed,
      active: [...this.engine.active.keys()],
      tools: [...this.other.keys()],
      mcp: tools,
      events: db.events({}, 40),
    };
  }
  async extra(key, fn) {
    check(
      !this.engine.stopped && !this.engine.closed && !this.other.has(key),
      'Aktion gesperrt oder bereits aktiv'
    );
    const item = { ctrl: new AbortController() };
    this.other.set(key, item);
    item.done = fn(item.ctrl.signal);
    try {
      return await item.done;
    } finally {
      this.other.delete(key);
    }
  }
  async shutdown() {
    clearInterval(this.monitorTimer);
    for (const j of this.other.values()) j.ctrl.abort();
    await this.engine.shutdown();
    await Promise.allSettled([...this.other.values()].map((j) => j.done));
    if (this.agents.probing) await this.agents.probing.catch(() => {});
    if (!this.db.failed) this.db.log('SYSTEM_STOPPED', 'Server beendet');
    this.db.close();
  }
  async project(x) {
    const old = x.id ? this.db.need('projects', x.id) : null;
    const info = await inspect(old?.root || str(x.root), { trusted: old?.trusted });
    if (old?.remote) check(old.remote === info.remote, 'Remote geändert');
    protectRoot(info.root, this.cfg, this.engine.sources);
    check(
      !this.db
        .list('projects')
        .some((p) => p.id !== old?.id && p.root?.toLowerCase() === info.root.toLowerCase()),
      'Bereits registriert'
    );
    const p = {
      ...old,
      ...info,
      id: old?.id || id('project'),
      name: str(x.name || old?.name || path.basename(info.root), 120),
      integration: old?.integration || 'nexus/integration',
      protected: old?.trusted ? old.protected : (x.protected || old?.protected || []).map((f) => str(f, 250)),
      localOnly: x.localOnly ?? old?.localOnly ?? true,
      lead: x.lead || old?.lead || this.engine.settings.lead,
      rules: old?.trusted
        ? old.rules
        : str(x.rules || old?.rules || 'Projektgrenzen und Testvorgaben prüfen.', 5000),
      readOnly: old?.trusted ? old.readOnly : !!(x.readOnly ?? old?.readOnly),
      unavailable: null,
    };
    if (x.autonomy != null) p.autonomy = bounded(x.autonomy, 0, 3);
    if (!p.trusted) p.nodeTests = suiteFiles(x.nodeTests ?? old?.nodeTests ?? []);
    check(this.db.need('agents', p.lead).roles.includes('lead'), 'Profil ohne Leitungsrolle');
    this.db.log('PROJECT_ANALYZED', p.name, { project: p.id }, { project: p }, [['projects', p]]);
    return p;
  }
  async action(op, x = {}) {
    const e = this.engine,
      db = this.db;
    const save = (kind, o, type, title, meta = {}) => {
      db.log(type, title, meta, o, [[kind, o]]);
      return o;
    };
    switch (op) {
      case 'remove': {
        const { kind, id } = x;
        check(['agents', 'projects', 'themes', 'workflows'].includes(kind), 'Objekttyp gesperrt');
        const original = db.need(kind, id);
        const references = [
          'projects',
          'sessions',
          'migrations',
          'tasks',
          'settings',
          'messages',
          'memory',
        ].flatMap((k) => db.list(k));
        if (kind === 'projects')
          check(
            !original.trusted && !references.some((r) => r.project === id),
            'Projekt besitzt Verknüpfungen. Archivieren ist weiterhin möglich.'
          );
        if (kind === 'agents')
          check(
            !this.agents.active.has(id) &&
              !references.some((r) =>
                [
                  r.lead,
                  r.leadUsed,
                  r.fallback,
                  r.agent,
                  r.worker?.id,
                  r.reviewer,
                  r.review?.agent,
                  r.current?.id,
                ].includes(id)
              ),
            'Profil ist zugeordnet. Deaktivieren ist weiterhin möglich.'
          );
        db.log('CONFIG_REMOVED', 'Eintrag entfernt', {}, { kind, original }, [], null, [[kind, id]]);
        return;
      }
      case 'mcp':
        return callTool(this, x);
      case 'refresh':
        await this.agents.refresh();
        return this.agents.profiles();
      case 'agent': {
        const old = x.id ? db.need('agents', x.id) : null;
        check(!this.agents.active.has(x.id), 'Profil beschäftigt');
        const a = profile({ ...old, ...x }, this.registry, old);
        return save('agents', a, 'AGENT_REGISTERED', a.name, { agent: a.id });
      }
      case 'project':
        return this.project(x);
      case 'provision': {
        const name = str(x.name, 100);
        const root = await this.extra('provision', (signal) =>
          provision(this.cfg, x, {
            signal,
            sources: e.sources,
            log: (type, title, payload) => db.log(type, title, {}, payload),
          })
        );
        return this.project({ root, name, readOnly: x.mode === 'clone', localOnly: true });
      }
      case 'archive': {
        const p = db.need('projects', x.id);
        check(![...e.active.values()].some((j) => j.project === p.id), 'Aktive Aufgaben zuerst stoppen');
        return save('projects', { ...p, archived: !p.archived }, 'PROJECT_UPDATED', p.name, {
          project: p.id,
        });
      }
      case 'project-stop':
        for (const s of db.list('sessions').filter((s) => s.project === x.id && s.status === 'running'))
          e.sessionAction(s.id, 'pause');
        for (const t of db.list('tasks').filter((t) => t.project === x.id && t.status !== 'planned'))
          e.stop(t.id, true);
        return;
      case 'agent-stop': {
        const active = this.agents.active.get(x.id);
        check(active, 'Kein laufender Auftrag');
        return e.stop(active, true, 'Agent angehalten');
      }
      case 'workflow':
        return save('workflows', workflow(x), 'WORKFLOW_CREATED', 'Ablauf gespeichert');
      case 'task':
        return e.create(x);
      case 'edit':
        return e.edit(x.id, x);
      case 'queue':
        return e.queue(x.id);
      case 'pause':
        return e.stop(x.id, true);
      case 'cancel':
        return e.stop(x.id);
      case 'integrate':
        return e.integrate(x.id);
      case 'run-tests':
        return e.testProject(x.id, x.digest);
      case 'reject': {
        const t = db.need('tasks', x.id);
        check(['completed', 'reviewed'].includes(t.status) && t.kind !== 'planning', 'Kein offenes Ergebnis');
        e.reopenSession(t);
        return e.save(
          { ...t, status: 'paused', review: null, feedback: { findings: str(x.text) } },
          'REJECTION',
          'Ergebnis zurückgegeben',
          { text: x.text }
        );
      }
      case 'session':
        return e.start(x);
      case 'session-control':
        return e.sessionAction(x.id, x.action, x.lead, x.minutes);
      case 'emergency':
        for (const j of this.other.values()) j.ctrl.abort();
        return e.emergency(true);
      case 'unlock':
        return e.emergency(false);
      case 'settings':
        return save('settings', settings(x, e.settings, db), 'CONFIG_CHANGED', 'Einstellungen gespeichert');
      case 'message': {
        const project = x.project || null,
          agent = x.agent || null,
          task = x.task || null;
        if (project) db.need('projects', project);
        if (task) check(!project || db.need('tasks', task).project === project, 'Projekt passt nicht');
        if (agent) db.need('agents', agent);
        const m = {
          id: id('msg'),
          text: str(x.text, 4000),
          project,
          agent,
          task,
          time: new Date().toISOString(),
        };
        return save('messages', m, 'USER_MESSAGE', 'Anweisung von ' + this.cfg.user, {
          project,
          task,
          agent,
          sender: this.cfg.user,
          recipient: agent || project || 'Alle',
        });
      }
      case 'memory': {
        const p = db.need('projects', x.project);
        const n = {
          id: id('note'),
          text: str(x.text, 6000),
          project: p.id,
          head: p.head,
          pinned: !!x.pinned,
          time: new Date().toISOString(),
        };
        return save('memory', n, 'KNOWLEDGE_CREATED', 'Projektnotiz', { project: p.id });
      }
      case 'pin': {
        const n = db.need('memory', x.id);
        return save('memory', { ...n, pinned: !n.pinned }, 'KNOWLEDGE_UPDATED', 'Kontext geändert', {
          project: n.project,
        });
      }
      case 'theme': {
        check(x.theme && JSON.stringify(x.theme).length <= 12000);
        const o = {
          id: x.id ? db.need('themes', x.id).id : id('theme'),
          theme: x.theme,
          name: str(x.name, 50),
        };
        return save('themes', o, 'THEME_SAVED', 'Design gespeichert');
      }
      case 'migration':
        return addMigration(db, x);
      case 'inventory':
        return this.extra(x.id, (signal) => inventory(db, x.id, signal));
      case 'ollama': {
        const model = this.agents.health.ollama?.models?.find((m) => m.id === x.model);
        check(model?.allowed, 'Modell nicht freigegeben');
        const log = (type, title, payload) =>
          db.log(type, title, { model: model.id, sender: 'ollama' }, payload);
        const mode = x.mode;
        check(['generate', 'chat', 'embed', 'load', 'unload'].includes(mode));
        const prompt = ['load', 'unload'].includes(mode) ? '' : str(x.prompt, 8000);
        const answer = await this.extra('ollama', (signal) =>
          this.registry.ollama.invoke({
            model,
            settings: e.settings,
            signal,
            log,
            mode,
            prompt,
            effort: 'low',
          })
        );
        this.agents.health.ollama = await this.registry.ollama.detect();
        return answer;
      }
      case 'verify':
        return { count: db.verify() };
      case 'backup':
        return { file: db.backup() };
      default:
        throw new Error('Unbekannte Aktion');
    }
  }
}
