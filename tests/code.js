import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { temp, fixture } from './fixture.js';
import { configuration, root } from '../src/config.js';
import { Core } from '../src/core.js';
import { git } from '../src/git.js';
import { sha, check, readText } from '../src/security.js';

const testFile = 'tests/limit.test.mjs';
const source = 'limit.mjs';
const suite = `import test from 'node:test';
import assert from 'node:assert/strict';
import {limit} from '../limit.mjs';
test('Untergrenze',()=>assert.equal(limit(-7,1,4),1));
test('Obergrenze',()=>assert.equal(limit(8,-2,5),5));
test('Innenwert',()=>assert.equal(limit(0.125,-1,1),0.125));
test('Gleiche Grenzen',()=>assert.equal(limit(42,0,0),0));
test('Ungültiger Bereich',()=>assert.throws(()=>limit(10,9,1),RangeError));
test('Keine stillschweigende Typumwandlung',()=>{
  for(const arg of [NaN,Infinity,-Infinity,'1',false,null,undefined]){
    for (const pos of [0,1,2]) {
      const args=[0,0,1];args[pos]=arg;
      assert.throws(()=>limit(...args),TypeError);
    }
  }
});
`;
async function prepare() {
  const f = await fixture(temp('code-'));
  const { db, agents, engine, repo, dir, project } = f;
  try {
    fs.mkdirSync(path.join(repo, 'tests'));
    fs.writeFileSync(path.join(repo, testFile), suite);
    await git(repo, ['add', testFile]);
    await git(repo, [
      '-c',
      'user.name=NEXUS',
      '-c',
      'user.email=test@localhost',
      'commit',
      '-m',
      'Verbindliche Spezifikation',
    ]);
    db.log('PROJECT_UPDATED', 'Testvorgabe', {}, {}, [['projects', { ...project, nodeTests: [testFile] }]]);
    agents.health.ollama = await agents.registry.ollama.detect();
    const t = engine.create({
      project: project.id,
      kind: 'implementation',
      files: [source],
      context: [testFile],
      goal: 'Implementiere ausschließlich das JavaScript-Modul limit.mjs. Exportiere die reine Funktion limit(value, min, max). Werte außerhalb der Grenzen werden auf die nächste Grenze gesetzt. Bei jedem nicht endlichen oder nicht numerischen Argument TypeError, bei min > max RangeError auslösen. Keine Imports, keine Seiteneffekte.',
      criteria:
        'Die Funktion erfüllt die mitgelieferten Tests aus tests/limit.test.mjs. Keine Ausführung behaupten. Diese Tests werden nach dem Review separat gestartet.',
      checks: [{ path: source, type: 'contains', expected: 'export function limit' }],
    });
    engine.queue(t.id);
    console.log(path.basename(dir), t.id);
    while (engine.active.size) await wait(250);
    const result = db.need('tasks', t.id);
    console.log(result.status, result.reason || '', result.review?.findings);
    assert.equal(result.status, 'reviewed');
    const text = readText(result.tree.dir, source);
    console.log(text);
    console.log('Prüfsumme', sha(text));
    console.log('Noch keine Ausführung der Modelldatei.');
  } finally {
    await engine.shutdown();
    db.close();
  }
}
async function verify(folder, hash) {
  check(/^code-[a-zA-Z0-9_-]+$/.test(folder) && /^[a-f0-9]{64}$/.test(hash), 'Exakte Freigabe erforderlich');
  const cfg = configuration({
    data: path.join(root, '.run', folder, 'data'),
    projects: [],
    allowSubscriptionCLI: false,
    port: 0,
  });
  const c = await new Core(cfg).init({ probe: false });
  try {
    const t = c.db.list('tasks')[0];
    const p = c.db.need('projects', 'sample');
    assert.equal(t.status, 'reviewed');
    assert.equal(sha(readText(t.tree.dir, source)), hash);
    assert.equal(readText(t.tree.dir, testFile).replaceAll('\r\n', '\n'), suite.replaceAll('\r\n', '\n'));
    await assert.rejects(c.engine.integrate(t.id), /Projektprüfungen/);
    const checked = await c.engine.testProject(t.id, t.snapshot.digest);
    console.log(checked.suite.output);
    assert(checked.suite.ok);
    const commit = await c.engine.integrate(t.id);
    assert.equal(await git(p.root, ['rev-parse', p.integration]), commit);
    assert(!fs.existsSync(path.join(p.root, source)));
    console.log('Geprüft und lokal integriert', commit, c.db.verify());
  } finally {
    await c.shutdown();
  }
}
if (process.argv[2] === 'verify') await verify(process.argv[3], process.argv[4]);
else await prepare();
