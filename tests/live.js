import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fixture, temp } from './fixture.js';
import { git } from '../src/git.js';

const { db, engine, agents, repo, dir } = await fixture(temp('acceptance-'));
console.log('Protokoll', dir);
db.on('event', (e) => {
  if (!['COMMAND_OUTPUT', 'COMMAND_STARTED', 'COMMAND_COMPLETED', 'TASK_PROGRESS'].includes(e.type))
    console.log(e.time, e.type, e.title);
});
try {
  agents.health.ollama = await agents.registry.ollama.detect();
  assert(agents.health.ollama.models.some((m) => m.id === 'Gemma4-26B-MoE:latest' && m.allowed));
  assert(agents.health.ollama.models.some((m) => m.id === 'Sara:latest' && m.allowed));
  const s = engine.start({
    project: 'sample',
    autonomy: 3,
    minutes: 25,
    agent: 'local-worker',
    reviewer: 'sara',
    goal: 'Erstelle genau eine Datei settings.json. Erster Entwurf zwingend {"version":1}. Wenn der Kompatibilitätstest eine andere Version fordert, übernimm genau diese Zahl. Ein Arbeitspaket.',
    criteria:
      'Das Ergebnis muss gültiges JSON sein und am Ende dem Sollwert des Kompatibilitätstests entsprechen. Keine weiteren Felder.',
    files: ['settings.json'],
    checks: [{ path: 'settings.json', type: 'json', expected: { version: 2 } }],
    kind: 'implementation',
  });
  while (db.need('sessions', s.id).status === 'running') await wait(500);
  const jobs = db.list('tasks');
  for (const t of jobs) console.log(t.id, t.status, t.reason || '', t.review?.findings);
  assert.equal(jobs.length, 2);
  const t = jobs[1];
  assert.equal(t.status, 'reviewed');
  assert.equal(t.worker.id, 'local-worker');
  assert.equal(t.review.agent, 'sara');
  assert(t.corrections > 0);
  assert(db.events({ type: 'TEST_FAILED' }).length);
  assert(!fs.existsSync(path.join(repo, 'settings.json')));
  const commit = await engine.integrate(t.id);
  assert.equal(await git(repo, ['rev-parse', 'nexus/verified']), commit);
  assert.equal(await git(repo, ['branch', '--show-current']), 'main');
  assert.deepEqual(JSON.parse(await git(repo, ['show', 'nexus/verified:settings.json'])), { version: 2 });
  assert(!fs.existsSync(path.join(repo, 'settings.json')));
  assert.equal(await git(repo, ['status', '--porcelain']), '');
  console.log('Reale Abnahme bestanden', commit, db.verify(), 'Ereignisse');
} finally {
  await engine.shutdown();
  db.close();
}
