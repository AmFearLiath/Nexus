import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { fixture, temp } from './fixture.js';
import { Store } from '../src/store.js';

const { agents, db, engine, cfg } = await fixture(temp('stop-'));
try {
  agents.health.ollama = await agents.registry.ollama.detect();
  const t = engine.create({
    project: 'sample',
    agent: 'local-worker',
    reviewer: 'sara',
    goal: 'Erstelle eine ausführliche alphabetische Liste mit 50 unterschiedlichen deutschen Vornamen und ihrer Bedeutung.',
  });
  let stream = false;
  db.on('event', (ev) => {
    if (ev.type === 'TASK_PROGRESS' && ev.task === t.id && !stream) {
      stream = true;
      console.log('Realer Stream aktiv', ev.seq);
      engine.emergency(true);
    }
  });
  engine.queue(t.id);
  while (engine.active.size) await wait(100);
  assert(stream);
  assert.equal(db.need('tasks', t.id).status, 'paused');
  assert.equal(db.events({ type: 'EMERGENCY_STOP' }).length, 1);
  assert.equal(db.events({ type: 'TASK_COMPLETED' }).length, 0);
  assert.equal(db.events({ type: 'REVIEW_REQUESTED' }).length, 0);
  assert.equal(agents.registry.ollama.busy, false);
  assert.throws(() => engine.queue(t.id), /gesperrt/);
  console.log('Not-Aus und Abbruch der eigenen Anfrage bestätigt');
} finally {
  await engine.shutdown();
  db.close();
}
const check = new Store(cfg.data);
assert.equal(check.need('system', 'stop').on, true);
assert(check.verify() > 0);
console.log('Sperre nach Neustart bestätigt');
check.close();
