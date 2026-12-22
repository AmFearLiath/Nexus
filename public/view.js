import { icon, landscape } from './icons.js';
export const h = (x) =>
  String(x ?? '').replace(
    /[<>"'&]/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k]
  );
export const fmt = (n) => (n == null ? '–' : Number(n).toLocaleString('de-DE'));
export const time = (t) => (t ? new Date(t).toLocaleTimeString('de-DE') : '–');
export const date = (t) => (t ? new Date(t).toLocaleString('de-DE') : '–');
export const size = (n) =>
  n == null ? 'unbekannt' : n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : (n / 1e6).toFixed(1) + ' MB';
export const pages = {
  home: 'Dashboard',
  folder: 'Projekte',
  task: 'Aufgaben',
  session: 'Sitzungen',
  migrate: 'Migrationen',
  workflow: 'Workflows',
  bot: 'Agenten',
  model: 'Modelle',
  activity: 'Live-Aktivität',
  chat: 'Kommunikation',
  review: 'Code-Reviews',
  git: 'Git-Verwaltung',
  book: 'Projektgedächtnis',
  ollama: 'Ollama',
  tools: 'Werkzeuge & MCP',
  monitor: 'Ressourcen',
  stats: 'Statistiken',
  log: 'Ereignisprotokoll',
  replay: 'Sitzungswiedergabe',
  theme: 'Theme-Editor',
  settings: 'Einstellungen',
};
export const labels = {
  planned: 'Geplant',
  queued: 'Wartet',
  assigned: 'Zugewiesen',
  running: 'In Arbeit',
  paused: 'Pausiert',
  review: 'In Prüfung',
  reviewed: 'Geprüft',
  correcting: 'Korrektur',
  blocked: 'Blockiert',
  cancelled: 'Abgebrochen',
  completed: 'Abgeschlossen',
  failed: 'Fehler',
  integrated: 'Integriert',
  expired: 'Zeitlimit',
  integrating: 'Integration',
  testing: 'Projekttests',
  present: 'Medien belegt',
  mixed: 'Gemischt',
  partial: 'Teilübernahme',
  missing: 'Pfad fehlt',
  excluded: 'Ausgeschlossen',
  lead: 'Leitung',
  worker: 'Umsetzung',
  analysis: 'Analyse',
  documentation: 'Dokumentation',
  implementation: 'Implementierung',
  planning: 'Planung',
  security: 'Sicherheitsprüfung',
  auto: 'Automatisch',
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
};
export const l = (x) => (Object.hasOwn(labels, x) ? labels[x] : x);
export const find = (arr, id) => arr.find((x) => x.id === id);
export const btn = (act, text, ic = '', id = '', cls = '') =>
  `<button type="button" class="${cls}" data-action="${act}" data-id="${h(id)}">${ic ? icon(ic, 16) : ''}${h(text)}</button>`;
export const iconBtn = (act, title, ic, id = '') =>
  `<button type="button" data-action="${act}" data-id="${h(id)}" aria-label="${h(title)}" title="${h(title)}" class="icon">${icon(ic)}</button>`;
export const go = (page, text = 'Alle anzeigen') =>
  `<a href="#${page}" class="more">${h(text)}${icon('arrow', 15)}</a>`;
export const flag = (status, tone = '') =>
  `<span class="flag ${tone || (['completed', 'reviewed', 'integrated'].includes(status) ? 'green' : ['running', 'review', 'correcting'].includes(status) ? 'accent' : ['blocked', 'failed'].includes(status) ? 'red' : '')}"><i></i>${h(l(status))}</span>`;
export const empty = (text, action = '') => `<div class="empty">${h(text)}${action}</div>`;
export const panel = (name, body, action = '', cls = '') =>
  `<section class="panel sys-card ${cls}">${name ? `<div class="panelhead"><h2>${name}</h2>${action}</div>` : ''}${body}</section>`;
export const code = (value) => {
  if (typeof value === 'string') return `<pre>${h(value)}</pre>`;
  const text = JSON.stringify(value, null, 2) || '';
  if (text.length > 100000) return `<pre>${h(text)}</pre>`;
  let start = 0,
    html = '';
  for (const match of text.matchAll(
    /"(?:\\.|[^"\\])*"(?::)?|(?:true|false|null)|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi
  )) {
    const token = match[0],
      cls = token.endsWith(':') ? 'accent' : token.startsWith('"') ? 'green' : 'warning';
    html += h(text.slice(start, match.index)) + `<span class="${cls}">${h(token)}</span>`;
    start = match.index + token.length;
  }
  return `<pre>${html + h(text.slice(start))}</pre>`;
};
export const kv = (rows) =>
  `<dl>${rows.map(([k, v]) => `<dt>${h(k)}</dt><dd>${h(v ?? '–')}</dd>`).join('')}</dl>`;
export function table(head, rows) {
  return rows.length
    ? `<div class="scroll"><table><thead><tr>${head.map((x) => `<th>${h(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : empty('Keine Einträge für diese Auswahl.');
}
const groups = [
  ['Arbeitsbereich', ['home', 'folder', 'task', 'session', 'migrate', 'workflow']],
  ['Orchestrierung', ['bot', 'model', 'activity', 'chat', 'review', 'git']],
  ['Weitere Bereiche', ['book', 'ollama', 'tools', 'monitor', 'stats', 'log', 'replay']],
];
export function sidebar(page, state) {
  const nav = (k) =>
    `<a href="#${k}" class="${page === k ? 'selected' : ''}" ${page === k ? 'aria-current="page"' : ''}>${icon(k === 'ollama' ? 'cube' : k, 18)}${h(pages[k])}${k === 'task' && state.active.length ? `<small>${state.active.length}</small>` : ''}</a>`;
  return `<a class="brand sc-brand-link" href="#home"><img src="/logo.svg" class="sc-brand-logo" width="34" height="34" alt="">NEXUS</a>
    <nav>${groups.map(([group, keys], i) => (i === 2 ? `<details ${keys.includes(page) ? 'open' : ''}><summary>${group}${icon('down', 15)}</summary>${keys.map(nav).join('')}</details>` : `<div class="group">${group}</div>${keys.map(nav).join('')}`)).join('')}</nav>
    <footer>${nav('theme')}${nav('settings')}<div class="user"><span class="avatar">${h(state.user.slice(0, 1))}</span><div><b>${h(state.user)}</b><small>Lokaler Administrator</small></div></div></footer>`;
}
export function top(page, state) {
  return `${iconBtn('menu', 'Menü', 'menu')}<div class="crumb"><span>Workspace</span>${icon('right', 14)}<b>${h(pages[page])}</b></div>
    <button class="search" data-action="search">${icon('search', 16)}<span>Suchen …</span><kbd>Strg K</kbd></button>
    <span id="live" class="live"><i></i>Verbinde</span>
    ${state.stopped ? btn('unlock', 'Entriegeln', 'lock', '', 'warning') : btn('emergency', 'Not-Aus', 'stop', '', 'danger')}`;
}
export function heading(page, state) {
  const actions = {
    home:
      btn('session-form', 'Neue Sitzung', 'play') + btn('task-form', 'Neue Aufgabe', 'plus', '', 'primary'),
    folder:
      btn('provision-form', 'Neu oder klonen', 'git') +
      btn('project-form', 'Projekt registrieren', 'plus', '', 'primary'),
    bot:
      btn('refresh', 'Status prüfen', 'refresh') + btn('agent-form', 'Neues Profil', 'plus', '', 'primary'),
    model: btn('refresh', 'Aktualisieren', 'refresh'),
    ollama: btn('refresh', 'Aktualisieren', 'refresh'),
    task: btn('task-form', 'Neue Aufgabe', 'plus', '', 'primary'),
    session: btn('session-form', 'Neue Sitzung', 'play', '', 'primary'),
    workflow: btn('workflow-form', 'Workflow erstellen', 'plus', '', 'primary'),
    book: btn('memory-form', 'Notiz erfassen', 'plus', '', 'primary'),
    chat: btn('message-form', 'Nachricht verfassen', 'chat', '', 'primary'),
    migrate: btn('migration-form', 'Migration anlegen', 'plus'),
    log:
      btn('verify', 'Integrität prüfen', 'review') +
      '<a class="button" href="/api/export">' +
      icon('export', 15) +
      ' JSONL</a>',
  };
  return `${state.stopped ? '<div class="notice red">Not-Aus aktiv. Aufgaben bleiben angehalten, bis du sie einzeln fortsetzt.</div>' : ''}
    <div class="heading"><h1>${h(pages[page])}</h1><div class="actions">${actions[page] || ''}</div></div>`;
}
const art = landscape();
const roles = (a) => a.roles.map((r) => (r === 'review' ? 'Review' : l(r))).join(' · ');
const agentIcon = (a) =>
  `<span class="tile ${a.adapter} ${a.id === 'sara' ? 'rose' : ''}">${icon({ astra: 'star', gemini: 'spark', claude: 'activity', sara: 'model', 'local-lead': 'cube', 'local-worker': 'cube' }[a.id] || 'bot', 19)}</span>`;
const agentStatus = (a) =>
  a.active
    ? flag('Beschäftigt', 'accent')
    : a.ready
      ? flag('Bereit', 'green')
      : flag(!a.enabled ? 'Inaktiv' : a.reason === 'Ungeprüft' ? 'Prüfung' : 'Offline');
const reason = (a) =>
  a.reason?.startsWith('node:fs')
    ? 'Benutzerprofil nicht zugänglich'
    : a.reason?.includes('home directory')
      ? 'Benutzerprofil nicht zugänglich'
      : a.reason;
function agents(state, compact) {
  const list = state.agents.filter((a) => !compact || a.enabled);
  const items = list
    .map(
      (a) =>
        `<button class="row agent" data-action="agent-detail" data-id="${h(a.id)}">${agentIcon(a)}<span class="grow"><b>${h(a.name)}</b><small>${h(compact ? (a.id === 'astra' ? 'Codex · Leitung' : a.id === 'claude' ? 'Claude Code' : a.id === 'gemini' ? 'Antigravity' : a.model.replace(':latest', '') || a.adapter) : roles(a))}</small></span>${agentStatus(a)}${compact ? '' : icon('right', 16)}</button>`
    )
    .join('');
  return panel(
    compact ? 'Agenten' : 'Agentenprofile',
    items || empty('Keine aktiven Profile.'),
    compact
      ? go('bot', 'Verwalten')
      : `<span class="muted">${list.filter((a) => a.ready).length} bereit</span>`,
    'roster'
  );
}
export function agentDetail(a, state) {
  return `<div class="row">${agentIcon(a)}<div class="grow"><b>${h(a.description)}</b><small>${h(roles(a))}</small></div>${agentStatus(a)}</div>
  ${a.reason ? `<div class="notice">${h(reason(a))}</div>` : ''}
  ${kv([
    ['Adapter', a.adapter],
    ['Modell', a.model || 'CLI-Standard'],
    ['Version', a.version],
    ['Programm', a.path || state.config.ollama],
    ['Anmeldung', a.adapter === 'ollama' ? 'Lokal' : a.auth || 'unbekannt'],
    ['Kontingent', 'unbekannt'],
    ['Letzte Prüfung', date(a.checked)],
    ['Antwortzeit', a.latency != null ? a.latency + ' ms' : null],
    ['Aktive Aufgabe', a.active],
    ['Fähigkeiten', a.skills.join(', ') || '–'],
  ])}
  <div class="actions">${btn('agent-form', 'Bearbeiten', 'edit', a.id)}${btn('agent-toggle', a.enabled ? 'Deaktivieren' : 'Aktivieren', 'bot', a.id)}
    ${a.active ? btn('agent-stop', 'Anhalten', 'pause', a.id) : btn('task-form', 'Zuweisen', 'plus', a.id)}${btn('agent-log', 'Protokoll', 'log', a.id)}
    ${!a.enabled ? btn('remove-agents', 'Entfernen', 'close', a.id) : ''}</div>`;
}
const tones = {
  present: 'mint',
  partial: 'blue',
  blocked: 'gold',
  mixed: 'lilac',
  excluded: 'gray',
  missing: 'rust',
};
export function matrix(m, compact) {
  if (!m.inventory)
    return empty('Inventar noch nicht erstellt.', btn('inventory', 'Inventur starten', 'refresh', m.id));
  const { counts, total } = m.inventory;
  const keys = Object.keys(tones).filter((k) => counts[k]);
  return `<div class="matrix">
    <div class="spread"><div><div class="route">${h(m.name.split(' – ')[0]).replace('→', icon('arrow', 18))}</div>
    <small>${fmt(total)} erfasste Positionen</small></div>${flag('Geplant', 'accent')}</div>
    <div class="stack" aria-label="Zusammensetzung des Inventars">${keys.map((k) => `<span class="${tones[k]}" style="flex:${counts[k]}" title="${l(k)} · ${fmt(counts[k])}"></span>`).join('')}</div>
    <div class="legend">${keys.map((k) => `<div><i class="${tones[k]}"></i>${h(l(k))}<b>${fmt(counts[k])}</b></div>`).join('')}</div>
    ${compact ? '' : '<p class="muted">Prüfsummen und Teilregister belegen den inventarisierten Stand. Lizenzen und fachliche Abnahmen bleiben separat zu prüfen.</p>'}
    </div>`;
}
const eventIcon = (k) =>
  k.startsWith('AGENT')
    ? 'bot'
    : k.startsWith('TEST')
      ? 'review'
      : k.startsWith('PROJECT')
        ? 'folder'
        : k.startsWith('MIGRATION')
          ? 'migrate'
          : k.startsWith('COMMAND')
            ? 'terminal'
            : k.startsWith('TASK')
              ? 'task'
              : k.startsWith('SESSION')
                ? 'session'
                : k.includes('DIFF')
                  ? 'git'
                  : k === 'USER_MESSAGE'
                    ? 'chat'
                    : k.includes('WARNING') || k.includes('ERROR')
                      ? 'alert'
                      : 'activity';
export function eventRows(events, { compact = false, state } = {}) {
  return events.length
    ? events
        .map((e) => {
          const project = find(state.projects, e.project)?.name?.split(' – ')[0];
          const agent = find(state.agents, e.agent)?.name;
          const title =
            e.type === 'AGENT_STATUS_CHANGED'
              ? (e.sender === 'ollama'
                  ? 'Ollama'
                  : (e.sender || 'CLI').replace(/^./, (s) => s.toUpperCase())) +
                ' · ' +
                (e.title.endsWith(' · verbunden') ? 'Verbindung bestätigt' : 'Nicht einsatzbereit')
              : e.title;
          return `<button class="row event ${e.severity}" data-action="event-detail" data-id="${e.seq}"><span class="evicon">${icon(eventIcon(e.type), 16)}</span>
      <span class="grow"><b>${h(title)}</b>${!compact ? `<small>${h([e.type, project, agent, e.task].filter(Boolean).join(' · '))}</small>` : ''}</span>
      ${!compact ? `<small>#${e.seq}</small>` : ''}<time title="${h(date(e.time))}">${time(e.time)}</time></button>`;
        })
        .join('')
    : empty('Noch keine passenden Ereignisse.');
}
export function conversation(events, state) {
  const name = (key) => find(state.agents, key)?.name || find(state.projects, key)?.name || key || 'NEXUS';
  return events.length
    ? `<div class="conversation">${events
        .slice()
        .reverse()
        .map((e) => {
          const sender = name(e.sender || e.agent);
          const dest = e.recipient ? ' → ' + name(e.recipient) : '';
          const topic = [find(state.projects, e.project)?.name, find(state.tasks, e.task)?.title]
            .filter(Boolean)
            .join(' · ');
          return `<button type="button" class="bubble ${e.type === 'USER_MESSAGE' ? 'mine' : ''}" data-action="event-detail" data-id="${e.seq}">
      <span class="spread"><b>${h(sender + dest)}</b><time>${time(e.time)}</time></span>
      <small>${h(e.title)}${topic ? ' · ' + h(topic) : ''}</small>
      <span class="long">${h(e.preview)}${e.more ? ' …' : ''}</span></button>`;
        })
        .join('')}</div>`
    : empty('Noch keine Nachrichten für diese Auswahl.');
}
export function taskRows(jobs, state) {
  return jobs.length
    ? jobs
        .map(
          (t) => `<button class="row task" data-action="task-detail" data-id="${h(t.id)}">
    <span class="evicon">${icon(t.tree ? 'git' : t.kind === 'planning' ? 'workflow' : 'task', 17)}</span><span class="grow">
    <b>${h(t.title)}</b><small>${h([l(t.kind), find(state.projects, t.project)?.name, find(state.agents, t.current?.id || t.agent)?.name].filter(Boolean).join(' · '))}</small></span>
    ${flag(t.status)}${icon('right', 16)}</button>`
        )
        .join('')
    : empty('Hier erscheinen geplante und laufende Aufgaben.', btn('task-form', 'Aufgabe erstellen', 'plus'));
}
function dashboard(state, project) {
  const p = find(state.projects, project) || state.projects.find((x) => !x.archived);
  if (!p)
    return panel(
      'Arbeitsbereich',
      empty(
        'Registriere ein lokales Git-Projekt, um zu beginnen.',
        btn('project-form', 'Projekt registrieren', 'plus')
      )
    );
  const m = state.migrations.find((m) => m.project === p.id);
  const tasks = state.tasks
    .filter((t) => t.project === p.id)
    .reverse()
    .slice(0, 4);
  const hero = `<section class="hero sys-card">${art}
    <div class="heroText"><div class="kicker">${icon('folder', 15)} Aktuelles Projekt ${state.projects.length > 1 ? iconBtn('switch', 'Projekt wechseln', 'down') : ''}</div>
    <h2>${h(p.name)}</h2>
    <div class="gitline">${icon('git', 15)} ${h(p.branch || 'Unbekannt')}<span>·</span> ${h(p.head?.slice(0, 7) || 'Kein Stand')}<span>·</span> ${p.unavailable ? 'Nicht verfügbar' : p.dirty ? fmt(p.dirty) + ' lokale Änderungen' : 'Sauberer Arbeitsbaum'}</div>
    <div class="heroLinks">${btn('project-detail', 'Projekt öffnen', 'folder', p.id)} ${p.readOnly ? `<span>${icon('lock', 13)} Nur Analyse</span>` : ''}</div></div></section>`;
  const recent = state.events.filter((e) => e.type !== 'TASK_PROGRESS').slice(0, 5);
  const taskPanel = panel('Aufgaben', taskRows(tasks, state), go('task', 'Alle Aufgaben'));
  return `<div class="dashboard"><div class="column">${hero}${m ? panel('Migration', matrix(m, true), go('migrate', 'Zum Inventar')) : taskPanel}
    ${panel('Letzte Aktivität', eventRows(recent, { compact: true, state }), go('activity', 'Live ansehen'))}</div>
    <div class="column">${agents(state, true)}${m ? taskPanel : ''}${resources(state, true)}</div></div>`;
}
function resources(state, compact) {
  const r = state.resources;
  const meter = (title, pct, value) =>
    `<div class="meter"><div class="spread">${title}<span>${h(value)}</span></div><progress max="100" ${pct != null ? `value="${pct}"` : ''}></progress></div>`;
  return panel(
    'Ressourcen',
    `<div class="pad">${meter('CPU', r.cpu, r.cpu == null ? 'Erfassung …' : r.cpu + ' %')}${meter('Arbeitsspeicher', 100 * (1 - r.free / r.ram), size(r.ram - r.free) + ' / ' + size(r.ram))}
  ${r.gpu ? meter('GPU', r.gpu.load, r.gpu.load + ' %') : ''}
  ${
    compact
      ? ''
      : kv([
          ['Grafikkarte', r.gpu?.name],
          ['VRAM', r.gpu ? `${r.gpu.used} / ${r.gpu.total} MiB` : null],
          ['CPU-Kerne', r.cores],
          ['NEXUS', size(r.rss)],
          ['Freier Speicher', size(r.space)],
          ['Laufzeit', r.uptime + ' s'],
          ['Node.js', r.version],
        ])
  }</div>`,
    compact ? go('monitor', 'Details') : ''
  );
}
export function taskDetail(t, state) {
  const canEdit = ['planned', 'blocked', 'failed', 'paused'].includes(t.status);
  const running = ['running', 'assigned', 'review', 'queued', 'correcting', 'testing'].includes(t.status);
  const suite = find(state.projects, t.project)?.nodeTests || [];
  return `<div class="spread">${flag(t.status)}<small>${h(t.id)}</small></div>
  <p class="long">${h(t.goal)}</p>${t.reason ? `<div class="notice">${h(t.reason)}</div>` : ''}
  <div class="actions">${canEdit ? btn('queue', t.status === 'paused' ? 'Fortsetzen' : 'Freigeben', 'play', t.id, 'primary') + btn('edit-form', 'Bearbeiten', 'edit', t.id) : ''}
  ${running ? btn('pause', 'Pausieren', 'pause', t.id) : ''}${running || canEdit ? btn('cancel', 'Abbrechen', 'close', t.id) : ''}
  ${t.status === 'reviewed' ? (suite.length ? btn('run-tests', 'Projekttests', 'terminal', t.id) : '') + btn('integrate', 'Lokal integrieren', 'git', t.id, 'primary') + btn('reject-form', 'Zurückgeben', 'edit', t.id) : ''}
  ${t.status === 'completed' && t.kind !== 'planning' ? btn('reject-form', 'Zurückgeben', 'edit', t.id) : ''}
  ${btn('message-form', 'Anweisung', 'chat', t.id)}${btn('task-log', 'Ereignisse', 'log', t.id)}</div>
  ${kv([
    ['Kriterien', t.criteria],
    ['Projekt', find(state.projects, t.project)?.name],
    ['Sitzung', t.session],
    ['Aufgabenart', l(t.kind)],
    ['Priorität', t.priority],
    ['Autonomie', t.autonomy],
    ['Budget', t.minutes + ' min'],
    ['Korrekturen', t.corrections + ' / ' + t.maxCorrections],
    ['Profil', find(state.agents, t.worker?.id || t.agent)?.name || 'Automatisch'],
    ['Modell', t.worker?.model || t.model || 'Automatisch'],
    ['Intensität', l(t.worker?.effort || t.effort)],
    ['Review', find(state.agents, t.review?.agent || t.reviewer)?.name || 'Unabhängig'],
    ['Worktree', t.tree?.dir],
    ['Commit', t.commit],
  ])}
  ${[
    ['Ergebnis', t.result],
    ['Testbericht', t.tests],
    ['Projekttests', t.suite],
    ['Review', t.review],
    ['Konfiguration', t],
  ]
    .filter((x) => x[1])
    .map(
      ([title, value]) =>
        `<details ${title === 'Ergebnis' ? 'open' : ''}><summary>${title}</summary>${code(value)}</details>`
    )
    .join('')}`;
}
export function projectDetail(p, state) {
  return `${p.dirty ? `<div class="notice">${fmt(p.dirty)} lokale Änderungen. NEXUS schützt diesen Arbeitsstand.</div>` : ''}
  ${kv([
    ['Arbeitsordner', p.root],
    ['Remote', p.remote],
    ['Branch', p.branch],
    ['Commit', p.head],
    ['Integrationsbranch', p.integration],
    ['Geprüft', date(p.checked)],
    ['Leitung', find(state.agents, p.lead)?.name],
    ['Modus', p.readOnly ? 'Analyse' : 'Isolierte Worktrees'],
    ['Regeln', p.rules],
    ['Geschützt', p.protected?.join(', ')],
    ['Testvorgaben', p.tests?.join(' · ')],
  ])}
  <div class="actions">${btn('project-check', 'Git prüfen', 'refresh', p.id)}${btn('project-form', 'Bearbeiten', 'edit', p.id)}${btn('project-stop', 'Anhalten', 'pause', p.id)}${btn('archive', p.archived ? 'Wiederherstellen' : 'Archivieren', 'folder', p.id)}
  ${p.archived && !p.trusted ? btn('remove-projects', 'Aus NEXUS entfernen', 'close', p.id) : ''}</div>`;
}
export const dashboardPage = dashboard;
export const resourcesPage = resources;
export const agentsPage = agents;
