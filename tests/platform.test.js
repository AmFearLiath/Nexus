import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { configuration, defaults } from '../src/config.js';
import { Core } from '../src/core.js';
import { serve } from '../src/api.js';
import { Store } from '../src/store.js';
import { validPath, resolveFile, redact, clean } from '../src/security.js';
import { run } from '../src/process.js';
import { Ollama } from '../src/ollama.js';
import { git, workspace, applyFiles, integrate } from '../src/git.js';
import { testChanges, runSuite, suiteFiles } from '../src/quality.js';
import { fixture, temp } from './fixture.js';
import { bridge } from '../tools/mcp.js';

const fresh = () => configuration({ data: temp(), projects: [], port: 0, allowSubscriptionCLI: false });
const end = async ({ engine, db }) => {
  await engine.shutdown();
  db.close();
};
const exists = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

test('Konfiguration lehnt externe Server und fremde Ollama-Endpunkte ab', () => {
  assert.throws(() => configuration({ host: '0.0.0.0' }), /Loopback/);
  assert.throws(() => configuration({ ollama: 'https://remote.invalid' }), /lokal/);
});
test('Sperren, Redaktionen, Sequenzen und Wiederanlauf', () => {
  const dir = temp();
  const s = new Store(dir);
  assert.throws(() => new Store(dir), /in Benutzung/);
  const event = s.log(
    'USER_MESSAGE',
    'Test',
    {},
    { text: 'password=DoNotStore', api_key: 'DoNotStore', nested: ['Bearer xyzsecret'] },
    [['tasks', { id: 'a', text: 'password=DoNotStore' }]]
  );
  assert(event.redacted);
  assert(!JSON.stringify(s.event(1)).includes('DoNotStore'));
  assert(!JSON.stringify(s.need('tasks', 'a')).includes('DoNotStore'));
  assert.throws(() => s.db.exec('DELETE FROM events'), /append only/);
  for (let i = 0; i < 230; i++) s.log('LOG', 'Zeile ' + i);
  assert.equal(s.verify(), 231);
  const file = s.backup();
  assert(fs.statSync(file).size);
  s.close();
  const other = new Store(dir);
  assert.equal(other.verify(), 232);
  assert.equal(other.list('tasks').length, 1);
  assert.equal(other.events({ after: 199, asc: true })[0].seq, 200);
  other.close();
});
test('Geheimnisse in verschachtelten Aufträgen', () => {
  for (const sample of [
    'Authorization: Bearer abcsecret',
    'https://someone:abcsecret@github.com',
    '{"api_key":"abcsecret"}',
    'password=abcsecret',
  ])
    assert(!clean(sample).includes('abcsecret'), sample);
  assert.equal(redact({ secret: 'X' }).secret, '[REDACTED]');
});
test('Pfadgrenzen, Geräte, Hardlinks und ausgeschlossene Quellen', () => {
  for (const f of [
    '../d',
    'a\\..\\d',
    'C:/test',
    '/abs',
    'a:alt',
    'NUL',
    'file./test',
    'a/b.',
    '.git/config',
    '.env',
    'node_modules/y',
    'Ashfall-x/app.js',
    '_reference/test',
    'donotuse/a',
    'protected/a.js',
  ])
    assert.throws(() => validPath(f, ['protected']), f);
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'x'), 'forbidden');
  fs.linkSync(path.join(dir, 'x'), path.join(dir, 'linked.txt'));
  assert.throws(() => resolveFile(dir, 'linked.txt'), /Verknüpfungen/);
});
test('Realer Prozess liefert Exit, stdout, stderr, Zeitlimit und kontrollierten Abbruch', async () => {
  const r = await run(process.execPath, ['-e', 'console.log(42); console.error(43);process.exitCode=3'], {
    allow: [3],
  });
  assert.equal(r.code, 3);
  assert.equal(r.out.trim(), '42');
  assert.equal(r.err.trim(), '43');
  for (const external of [false, true]) {
    let pid;
    const c = new AbortController();
    const p = run(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {
      timeout: external ? 10000 : 330,
      signal: c.signal,
      log: (type, title, x) => {
        if (type === 'COMMAND_STARTED') pid = x.pid;
      },
    });
    await wait(120);
    assert(exists(pid));
    if (external) c.abort(new Error('Gestoppt'));
    await assert.rejects(p, external ? /Gestoppt/ : /Zeitlimit/);
    assert(!exists(pid));
  }
});
test('Ollama blockiert unzulässige Modelle vor jeder Netzwerkaktivität', async () => {
  const o = new Ollama(fresh());
  let calls = 0;
  o.request = () => {
    calls++;
  };
  await assert.rejects(o.invoke({ model: { id: 'not-allowed', allowed: true } }), /nicht freigegeben/);
  assert.equal(calls, 0);
});
test('Echte Git-Isolation, Pfadschutz, Prüfergebnis und Manipulationssperre', async () => {
  const f = await fixture();
  try {
    const { cfg, project, engine, repo } = f;
    const ref = await git(repo, ['rev-parse', 'main']);
    const t = engine.create({
      project: project.id,
      goal: 'Zähler',
      kind: 'implementation',
      files: ['data.json'],
      checks: [{ type: 'json', path: 'data.json', expected: { count: 7 } }],
    });
    const ctx = engine.context(t, new AbortController().signal);
    await assert.rejects(workspace(cfg, { ...project, integration: 'main' }, t, ctx), /Branch/);
    await assert.rejects(workspace({ ...cfg, readOnlyRoots: [repo] }, project, t, ctx), /Geschützter/);
    await assert.rejects(workspace(cfg, { ...project, readOnly: true }, t, ctx), /Analyse/);
    fs.writeFileSync(path.join(repo, 'README.md'), 'Bearbeitung');
    await assert.rejects(workspace(cfg, project, t, ctx), /Lokale Änderungen/);
    assert.equal(fs.readFileSync(path.join(repo, 'README.md'), 'utf8'), 'Bearbeitung');
    fs.writeFileSync(path.join(repo, 'README.md'), 'Testprojekt\n');
    t.tree = await workspace(cfg, project, t, ctx);
    await assert.rejects(
      applyFiles(project, t, [{ path: 'README.md', content: 'Falsch' }], ctx),
      /nicht freigegeben/
    );
    await assert.rejects(
      applyFiles(project, t, [{ path: 'data.json', content: '{"password":"abc"}' }], ctx),
      /Zugangsdaten/
    );
    t.snapshot = await applyFiles(project, t, [{ path: 'data.json', content: '{"count":3}' }], ctx);
    assert.equal((await testChanges(t, project, ctx)).ok, false);
    t.snapshot = await applyFiles(project, t, [{ path: 'data.json', content: '{"count":7}' }], ctx);
    t.tests = await testChanges(t, project, ctx);
    assert(t.tests.ok);
    assert(!fs.existsSync(path.join(repo, 'data.json')));
    await assert.rejects(integrate(cfg, project, t, ctx), /Freigaben/);
    const lock = { ...t, status: 'reviewed', review: { approved: true, agent: 'a' }, worker: { id: 'a' } };
    await assert.rejects(integrate(cfg, project, lock, ctx), /Freigaben/);
    fs.writeFileSync(path.join(t.tree.dir, 'data.json'), '{}');
    await assert.rejects(
      integrate(cfg, project, { ...lock, review: { approved: true, agent: 'b' } }, ctx),
      /Unbekannte Änderung/
    );
    assert.equal(await git(repo, ['rev-parse', 'main']), ref);
  } finally {
    await end(f);
  }
});
test('Mehrfachstart, Not-Aus, Wiederherstellung und globaler Sperrzustand', async () => {
  const f = await fixture();
  const { db, engine, cfg } = f;
  const t = engine.create({ project: 'sample', goal: 'Projekt prüfen' });
  engine.queue(t.id);
  assert.throws(() => engine.queue(t.id), /startbar/);
  engine.emergency(true);
  await Promise.allSettled([...engine.active.values()].map((j) => j.done));
  assert.equal(db.need('tasks', t.id).status, 'paused');
  assert.throws(() => engine.queue(t.id), /gesperrt/);
  const task = engine.create({ project: 'sample', goal: 'Neustart prüfen' });
  await engine.shutdown();
  db.log('TASK_STARTED', 'Wiederanlaufprobe', { task: task.id }, {}, [
    ['tasks', { ...task, status: 'running' }],
  ]);
  db.close();
  const c = await new Core(cfg).init({ probe: false });
  assert(c.engine.stopped);
  assert.equal(c.db.need('tasks', task.id).status, 'paused');
  assert.equal(c.engine.active.size, 0);
  await c.shutdown();
});
test('Manuelle Projektprüfung führt eine echte Node-Testsuite am isolierten Stand aus', async () => {
  const f = await fixture();
  try {
    const { cfg, project, engine, repo } = f;
    assert.throws(() => suiteFiles(['../outside.js']));
    fs.mkdirSync(path.join(repo, 'tests'));
    const testFile = 'tests/state.test.js';
    fs.writeFileSync(
      path.join(repo, testFile),
      `const test=require('node:test');
      test('Daten',()=>require('node:assert').equal(require('../data.json').version,2));\n`
    );
    await git(repo, ['add', testFile]);
    await git(repo, ['-c', 'user.name=NEXUS', '-c', 'user.email=test@localhost', 'commit', '-m', 'Prüfung']);
    const t = engine.create({
      project: project.id,
      goal: 'Zustand',
      kind: 'implementation',
      files: ['data.json'],
    });
    const ctx = engine.context(t, new AbortController().signal);
    const p = { ...project, nodeTests: suiteFiles([testFile]) };
    t.tree = await workspace(cfg, p, t, ctx);
    for (const version of [1, 2]) {
      t.snapshot = await applyFiles(p, t, [{ path: 'data.json', content: JSON.stringify({ version }) }], ctx);
      const suite = await runSuite(t, p, ctx);
      assert.equal(suite.ok, version === 2, suite.output);
      assert.match(suite.output, /Daten/);
    }
    assert(!fs.existsSync(path.join(repo, 'data.json')));
  } finally {
    await end(f);
  }
});
test('Speicherfehler stoppt die Auftragsverarbeitung ohne weiteren Start', async () => {
  const f = await fixture();
  try {
    const t = f.engine.create({ project: 'sample', goal: 'Speicherprobe' });
    f.db.db.exec('PRAGMA query_only=ON');
    assert.throws(() => f.engine.queue(t.id));
    assert(f.db.failed);
    assert(f.engine.stopped);
    assert.equal(f.engine.active.size, 0);
  } finally {
    await end(f);
  }
});
test('Agentenauswahl trennt Modelle und respektiert Intensitätsvorgaben', async (ctx) => {
  const f = await fixture();
  try {
    const { agents, project, engine } = f;
    agents.health.ollama = await agents.registry.ollama.detect().catch(() => null);
    if (!agents.health.ollama?.models?.some((m) => m.id === 'Sara:latest' && m.allowed))
      return ctx.skip('Lokales Testmodell fehlt');
    const t = engine.create({ project: project.id, goal: 'Prüfen' });
    const w = agents.select('worker', t, project);
    const r = agents.select(
      'review',
      { ...t, worker: { id: w.agent.id, model: w.model.id, adapter: 'ollama' } },
      project
    );
    assert.notEqual(w.model.id, r.model.id);
    assert.equal(w.effort, 'low');
    assert.equal(r.effort, 'low');
    f.db.log('CONFIG_CHANGED', 'Standardprofil', {}, defaults, [['settings', { ...defaults, id: 'global' }]]);
    const standard = agents.select(
      'review',
      { ...t, worker: { id: w.agent.id, model: w.model.id, adapter: 'ollama' } },
      project
    );
    assert.equal(standard.effort, 'high');
  } finally {
    await end(f);
  }
});
test(
  'HTTP und SSE mit Anmeldung, Origin-Schutz, Live-Auslieferung, Resume und Export',
  { timeout: 30000 },
  async () => {
    const cfg = fresh();
    const core = await new Core(cfg).init({ probe: false });
    const app = await serve(core);
    const { origin, key } = app.run;
    const headers = { 'X-Nexus-Key': key, 'Content-Type': 'application/json' };
    const get = (route, options = {}) => fetch(origin + '/api/' + route, { headers, ...options });
    const post = (route, x) => get(route, { method: 'POST', body: JSON.stringify(x) });
    const events = [];
    async function listen(after, num) {
      const c = new AbortController();
      const r = await get('stream?after=0', {
        headers: { ...headers, 'Last-Event-ID': String(after) },
        signal: c.signal,
      });
      let buf = '';
      for await (const text of r.body.pipeThrough(new TextDecoderStream())) {
        buf += text;
        const lines = buf.split('\n');
        buf = lines.pop();
        for (const line of lines)
          if (line.startsWith('data: ')) {
            events.push(JSON.parse(line.slice(6)));
            if (events.length === num) {
              c.abort();
              return;
            }
          }
      }
    }
    try {
      const html = await (await fetch(origin)).text();
      assert(html.includes('NEXUS'));
      assert.equal((await fetch(origin + '/api/state')).status, 401);
      assert.equal(
        (await get('state', { headers: { ...headers, origin: 'https://other.invalid' } })).status,
        403
      );
      assert.equal((await post('login', { key: 'no' })).status, 403);
      const c = (await post('login', { key })).headers.get('set-cookie');
      assert(c.includes('HttpOnly'));
      assert.equal(
        (await get('message', { method: 'POST', headers: { cookie: c }, body: '{}' })).status,
        403
      );
      const start = (await (await get('state')).json()).seq;
      const live = listen(start, 1);
      await wait(150);
      assert((await post('message', { text: 'Erste Nachricht' })).ok);
      await live;
      for (let i = 0; i < 75; i++) core.db.log('TEST_OUTPUT', 'Probe ' + i);
      await listen(events[0].seq, 76);
      assert.deepEqual(
        events.map((x) => x.seq),
        Array.from({ length: 76 }, (_, i) => start + i + 1)
      );
      const exported = (await (await get('export')).text()).trim().split('\n').map(JSON.parse);
      assert.equal(exported.length, core.db.verify());
      assert.equal((await post('exec', { command: 'anything' })).status, 400);
      assert.equal((await post('push', {})).status, 400);
      assert.equal((await post('deploy', {})).status, 400);
      assert((await post('emergency', {})).ok);
      assert.equal((await (await get('state')).json()).stopped, true);
    } finally {
      await app.close();
    }
  }
);

test('MCP-Brücke bindet den Projektumfang, verweigert Ausführung und protokolliert Aufrufe', async () => {
  const f = await fixture();
  await end(f);
  const core = await new Core(f.cfg).init({ probe: false });
  const app = await serve(core);
  try {
    const handle = bridge(app.run, 'sample');
    let serial = 0;
    const ask = (method, params) => handle({ id: ++serial, jsonrpc: '2.0', method, params });
    assert((await ask('tools/list')).error);
    const hello = await ask('initialize', { protocolVersion: '2025-11-25' });
    assert(hello.result.capabilities.tools);
    await handle({ jsonrpc: '2.0', method: 'notifications/initialized' });
    const catalog = await ask('tools/list');
    assert.equal(catalog.result.tools.length, 9);
    const call = (name, args) => ask('tools/call', { name, arguments: args });
    const p = await call('get_project_context', {});
    assert.equal(p.result.structuredContent.data.name, 'Beispiel');
    assert((await call('get_project_context', { project: 'unbekannt' })).result.isError);
    assert((await call('approve_task', {})).result.isError);
    assert((await call('create_task', { title: 'B', goal: 'C', files: ['data.json'] })).result.isError);
    const t = (await call('create_task', { title: 'Entwurf', goal: 'Analysieren' })).result.structuredContent
      .data;
    assert.equal(t.status, 'planned');
    assert.equal(core.db.need('tasks', t.id).project, 'sample');
    assert.equal(core.engine.active.size, 0);
    assert.equal(core.db.events({ type: 'MCP_REQUEST' }).length, 5);
    assert.equal(core.db.events({ type: 'MCP_RESPONSE' }).length, 2);
    assert.equal(core.db.events({ type: 'TOOL_ERROR' }).length, 3);
  } finally {
    await app.close();
  }
});

test('Projektanlage und lokaler Klon ohne Überschreiben des Quellstands', async () => {
  const cfg = fresh();
  cfg.workspace = temp('workspace-');
  const c = await new Core(cfg).init({ probe: false });
  try {
    const p = await c.action('provision', { name: 'Probe', slug: 'test', mode: 'new' });
    assert.equal(p.branch, 'main');
    assert.equal(p.dirty, 0);
    await assert.rejects(c.action('provision', { name: 'X', slug: 'test', mode: 'new' }), /vorhanden/);
    await assert.rejects(c.action('provision', { name: 'X', slug: '../x', mode: 'new' }), /Ordnername/);
    const copy = await c.action('provision', { name: 'Kopie', slug: 'test2', mode: 'clone', source: p.root });
    assert(copy.readOnly);
    assert.equal(copy.head, p.head);
    assert.notEqual(copy.root, p.root);
    assert.equal(await git(p.root, ['status', '--porcelain']), '');
  } finally {
    await c.shutdown();
  }
});

test('Abgelaufene Sitzung hält an und benötigt eine bewusste Budgetentscheidung', async () => {
  const f = await fixture();
  try {
    const { db, engine } = f;
    const s = {
      id: 'deadline',
      status: 'running',
      project: 'sample',
      lead: 'local-lead',
      localOnly: true,
      until: Date.now() - 1,
      minutes: 1,
    };
    db.log('SESSION_STARTED', 'Fristprüfung', { session: s.id }, {}, [['sessions', s]]);
    const t = engine.create({ goal: 'Vergleich', project: 'sample' }, s);
    engine.pump();
    assert.equal(db.need('tasks', t.id).status, 'paused');
    assert.equal(db.need('sessions', s.id).status, 'paused');
    assert.throws(() => engine.sessionAction(s.id, 'resume'), /Zeitbudget/);
    assert.throws(() => engine.sessionAction(s.id, 'resume', 'astra', 1), /zulässig/);
    engine.sessionAction(s.id, 'resume', 'local-lead', 1);
    assert(db.need('sessions', s.id).until > Date.now());
    assert.equal(db.need('tasks', t.id).status, 'paused');
    assert.equal(engine.active.size, 0);
    engine.sessionAction(s.id, 'cancel');
    assert.equal(db.need('tasks', t.id).status, 'cancelled');
  } finally {
    await end(f);
  }
});
