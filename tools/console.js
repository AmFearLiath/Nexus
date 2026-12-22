import { configuration, readJSON } from '../src/config.js';
import { link } from '../src/control.js';
import { check } from '../src/security.js';

const run = readJSON(configuration().run);
link(run);
async function request(op, data) {
  const response = await fetch(run.origin + '/api/' + op, {
    method: data ? 'POST' : 'GET',
    headers: { 'X-Nexus-Key': run.key, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
    redirect: 'error',
  });
  const value = await response.json();
  if (!response.ok) throw Error(value.error);
  return value;
}
const [op, id] = process.argv.slice(2);
const state = await request('state');
if (op === 'plan') {
  const m = state.migrations.find((m) => m.id === id);
  check(m?.inventory && m.adapter === 'audit-v1', 'Geprüftes Inventar erforderlich');
  check(
    !state.sessions.some((s) => s.migration === id && ['paused', 'running'].includes(s.status)),
    'Zu diesem Auftrag liegt bereits eine offene Sitzung vor'
  );
  const response = await request('session', {
    migration: m.id,
    project: m.project,
    minutes: 12,
    kind: 'analysis',
    autonomy: 2,
    localOnly: true,
    lead: 'local-lead',
    agent: 'local-worker',
    reviewer: 'sara',
    effort: 'low',
    goal: 'Erstelle genau ein Arbeitspaket für einen knappen schriftlichen Erstbefund zur Migration. Werte ausschließlich die mitgegebenen Inventardaten aus. Keine Dateiänderung. Nenne in einem Bericht die Anzahl aller Positionen, bestätigte Medienpaare und Teilübernahmen. Nenne die neuen Pfade und die Größenabweichung als offene Einzelfälle mit der nächsten sicheren Prüfung. Stelle klar, dass Prüfsummen allein weder Lizenz noch vollständige Funktion bestätigen. Keine weiteren Maßnahmen ausführen.',
    criteria:
      'Deutscher Prüfbericht mit korrekten Zahlen und Pfaden, klarer Abgrenzung der Teilübernahmen sowie konkreten nächsten Prüfungen vor der Übernahme. Keine erfundenen Prüfungen.',
  });
  console.log(response.id, 'Planung läuft bis', new Date(response.until).toISOString());
} else if (op === 'approve') {
  const t = state.tasks.find((t) => t.id === id);
  const s = state.sessions.find((s) => s.id === t?.session);
  check(
    t?.kind === 'analysis' &&
      t.status === 'planned' &&
      s?.localOnly &&
      s.migration &&
      s.reviewer === 'sara' &&
      s.agent === 'local-worker' &&
      !t.files.length,
    'Nur lokale Analyseentwürfe freigeben'
  );
  await request('queue', { id });
  console.log(t.id, 'zur Analyse freigegeben');
} else if (op === 'report') {
  const t = state.tasks.find((t) => t.id === id);
  check(t, 'Aufgabe nicht gefunden');
  console.log(JSON.stringify(t, null, 2));
} else if (op === 'backup' || op === 'verify') {
  console.log(await request(op, {}));
} else {
  console.log('NEXUS', state.seq, state.stopped ? 'GESTOPPT' : 'bereit');
  for (const a of state.agents) console.log(a.name, a.ready ? 'bereit' : 'inaktiv', a.active || '');
  for (const m of state.migrations)
    console.log(m.name, m.inventory?.total, m.inventory?.counts, m.inventory?.verified);
  for (const s of state.sessions) console.log(s.id, s.status);
  for (const t of state.tasks) console.log(t.id, t.title, t.status, t.reason || '');
  for (const e of state.events.slice(0, 4)) console.log(e.time, e.type, e.title.split('\n')[0].slice(0, 120));
}
