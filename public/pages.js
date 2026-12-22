import { icon } from './icons.js';
import {
  h,
  l,
  find,
  btn,
  iconBtn,
  go,
  flag,
  empty,
  panel,
  code,
  kv,
  table,
  fmt,
  date,
  size,
  time,
  agentsPage,
  resourcesPage,
  dashboardPage,
  taskRows,
  matrix,
  eventRows,
} from './view.js';
import { options, area, select, form, settingsPage } from './forms.js';
import * as theme from './theme.js';

const pad = (body) => `<div class="pad formstack">${body}</div>`;
const reverse = (items) => items.slice().reverse();
const statusProject = (p) =>
  p.unavailable
    ? flag('Fehlt', 'red')
    : p.archived
      ? flag('Archiviert')
      : p.readOnly
        ? flag('Nur Analyse', 'accent')
        : flag('Worktrees', 'green');
const named = (items, id) => h(find(items, id)?.name || '–');
const choose = (k, list, label, selected) =>
  `<select aria-label="${h(label)}" name="${k}">${options([['', label], ...list], selected)}</select>`;
const titles = {
  planning: 'Planung',
  analysis: 'Analyse',
  implementation: 'Entwicklung',
  documentation: 'Dokumentation',
  security: 'Sicherheit',
};
const taskActions = (t) => btn('task-detail', 'Öffnen', 'right', t.id);

function sessionRows(state) {
  return (
    reverse(state.sessions)
      .map((s) => {
        const jobs = state.tasks.filter((t) => t.session === s.id);
        return panel(
          h(s.goal.slice(0, 100)),
          pad(`<div class="spread">${flag(s.status)}<small>${date(s.created)}</small></div>
      ${kv([
        ['Projekt', find(state.projects, s.project)?.name],
        ['Leitung', find(state.agents, s.leadUsed || s.lead)?.name],
        ['Budget', s.minutes + ' min · bis ' + time(s.until)],
        ['Autonomie', s.autonomy],
        ['Ende', s.ended ? date(s.ended) : '–'],
        ['Meldung', s.reason],
      ])}
      <div class="actions">${s.status === 'running' ? btn('session-pause', 'Pausieren', 'pause', s.id) : ['paused', 'blocked'].includes(s.status) ? btn('session-resume', 'Fortsetzen', 'play', s.id) : ''}
      ${['running', 'paused', 'blocked'].includes(s.status) ? btn('session-cancel', 'Beenden', 'stop', s.id) : ''}${btn('session-log', 'Protokoll', 'log', s.id)}${btn('session-replay', 'Wiedergeben', 'replay', s.id)}</div>`) +
            taskRows(jobs, state)
        );
      })
      .join('') ||
    panel(
      'Sitzungen',
      empty(
        'Noch keine Sitzung gestartet. Ein Ziel und ein Zeitbudget genügen.',
        btn('session-form', 'Sitzung planen', 'play')
      )
    )
  );
}
function migrationPage(state, opt) {
  const m = find(state.migrations, opt.migration) || state.migrations[0];
  if (!m) return empty('Keine Migration registriert.');
  const p = find(state.projects, m.project);
  const jobs = state.tasks.filter((t) =>
    state.sessions.some((s) => s.id === t.session && s.migration === m.id)
  );
  const live = state.sessions.find((s) => s.migration === m.id && s.status === 'running');
  return `<div class="page">
    ${state.migrations.length > 1 ? select('migration', 'Profil', state.migrations, opt.migration) : ''}
    <div class="twocol">
      ${panel('Bestandsaufnahme', matrix(m, false), btn('inventory', 'Neu prüfen', 'refresh', m.id))}
      ${panel(
        'Migrationsauftrag',
        pad(
          kv([
            ['Quelle', m.source],
            ['Ziel', p.root],
            ['Leitung', find(state.agents, live?.leadUsed || live?.lead || p.lead)?.name],
            ['Stand', date(m.inventory?.created)],
            ['Sitzung', live ? 'Aktiv' : 'Keine aktive Sitzung'],
            ['Integration', p.integration],
            ['Modus', p.readOnly ? 'Nur Analyse' : 'Worktrees'],
          ]) +
            `<p class="muted">${h(m.strategy)}</p>` +
            (m.packages.length ? btn('session-form', 'Analyse planen', 'session', m.id, 'primary') : ' ')
        )
      )}
    </div>
    ${
      m.inventory?.verified
        ? panel(
            'Herkunftsabgleich',
            pad(
              kv([
                ['Quellhashes bestätigt', fmt(m.inventory.verified.source)],
                ['Zielmedien bestätigt', fmt(m.inventory.verified.target)],
                ['Abweichungen', fmt(m.inventory.verified.changed)],
                ['Neu erfasst', fmt(m.inventory.verified.additional)],
              ])
            )
          )
        : ''
    }
    ${jobs.length ? panel('Aufgaben und Reviews', taskRows(jobs, state), go('chat', 'Kommunikation')) : ''}
    ${
      m.packages.length
        ? panel(
            'Arbeitspakete',
            pad(
              `<p class="muted">Die Pakete sind vorgeplant. Jeder Start erfordert ein gesondertes Zeitbudget.</p>` +
                m.packages
                  .map(
                    ([title, source, goal, test], i) =>
                      `<details><summary>${i + 1}. ${h(title)}</summary>${kv([
                        ['Bezug', source],
                        ['Kriterium', goal],
                        ['Bereich und Prüfung', test],
                      ])}</details>`
                  )
                  .join('')
            )
          )
        : ''
    }
    ${panel('Inventar', pad(`<div class="toolbar" id="inventoryFilter"><input name="q" aria-label="Pfad oder Herkunft" placeholder="Pfad oder Herkunft suchen …" value="${h(opt.q)}">${choose('status', Object.keys(m.inventory?.counts || {}), 'Alle Befunde', opt.status)}</div>`) + '<div id="inventoryRows"></div>', `<a class="button" href="/api/export?migration=${encodeURIComponent(m.id)}">${icon('export', 15)} JSONL</a>`)}
    ${
      m.inventory?.contracts
        ? panel(
            'Verträge und Ausschlüsse',
            pad(`<details><summary>Dokumente und Prüfsummen</summary>${code(m.inventory.contracts)}</details>
      <details><summary>Module im Ziel</summary>${h(m.inventory.modules.join(' · '))}</details>
      <details><summary>Ausgeschlossene Inhalte</summary>${h(m.exclusions.join(' · '))}</details>`)
          )
        : ''
    }
  </div>`;
}
export function inventoryRows(data, opt) {
  const offset = opt.offset || 0;
  return (
    table(
      ['Quellpfad', 'Herkunft', 'Befund', 'Beleg'],
      data.rows.map((r, i) => [
        h(r.source),
        h(r.origin),
        flag(r.status),
        btn('item-detail', 'Details', 'eye', i),
      ])
    ) +
    `<div class="pad spread"><small>${fmt(offset + data.rows.length)} von ${fmt(data.count)} Treffern</small>
    <div class="actions">${offset ? btn('inv-prev', 'Zurück') : ''}${offset + data.rows.length < data.count ? btn('inv-next', 'Weiter', 'arrow') : ''}</div></div>`
  );
}
function eventPage(state, opt, page) {
  const replay = page === 'replay';
  const chat = page === 'chat';
  const controls = `<div class="toolbar" id="eventFilter">
    ${choose('project', state.projects, 'Alle Projekte', opt.project)}
    ${choose(
      'session',
      state.sessions.map((s) => [s.id, s.goal.slice(0, 50)]),
      'Alle Sitzungen',
      opt.session
    )}
    ${choose('task', state.tasks, 'Alle Aufgaben', opt.task)}
    ${choose('agent', state.agents, 'Alle Agenten', opt.agent)}
    ${
      chat
        ? ''
        : choose(
            'group',
            [
              ['terminal', 'Terminal'],
              ['chat', 'Kommunikation'],
            ],
            'Alle Typen',
            opt.group
          )
    }
    <input type="search" aria-label="Ereignisse suchen" name="q" value="${h(opt.q)}" placeholder="Ereignis suchen …">
    ${iconBtn('clear-filters', 'Filter zurücksetzen', 'close')}
  </div>`;
  return panel(
    replay ? 'Chronologische Wiedergabe' : chat ? 'Nachrichten und Entscheidungen' : 'Ereignisse',
    pad(
      controls +
        (replay
          ? `<div class="toolbar">${btn('replay-play', 'Start', 'play')}${btn('replay-pause', 'Pause', 'pause')}
      <select id="speed" aria-label="Geschwindigkeit"><option value="1">1×</option><option value="5">5×</option><option value="20">20×</option></select>
      <input id="seek" type="range" min="0" max="0" value="0" aria-label="Zeitpunkt"></div><div id="replayEvent"></div>`
          : '')
    ) + '<div id="eventRows"></div>',
    page === 'activity' ? go('log', 'Zum Protokoll') : ''
  );
}
function modelPage(state, local) {
  const info = state.health.ollama || {};
  const list = info.models || [];
  const tableBody = table(
    ['Modell', 'Größe', 'Kontext', 'Fähigkeiten', 'Status', 'Profil'],
    list.map((m) => [
      `<b>${h(m.id)}</b><small>${h(m.quantization)} · ${h(m.parameters)}</small>`,
      size(m.size),
      fmt(m.context),
      h(m.capabilities.join(' · ')),
      m.allowed ? (m.loaded ? flag('Geladen', 'green') : flag('Verfügbar', 'accent')) : flag('Gesperrt'),
      m.allowed ? btn('agent-form', 'Als Profil', 'plus', m.id) : '–',
    ])
  );
  const catalog = panel(
    'Lokaler Modellkatalog',
    tableBody,
    info.online ? flag('Ollama ' + info.version, 'green') : flag('Offline', 'red')
  );
  if (!local)
    return `<div class="page">${catalog}${panel('CLI-Modelle', pad('<p>Die verfügbare Modellliste ist über die installierten CLIs nicht bestätigt. Ohne explizite Modell-ID gilt der jeweilige Anbieterstandard.</p>'), go('bot', 'Profile bearbeiten'))}</div>`;
  const allowed = list.filter((m) => m.allowed).map((m) => m.id);
  return `<div class="page">${panel(
    'Ollama-Anfrage',
    pad(
      allowed.length
        ? form(
            'ollama',
            `<div class="fields">${select('model', 'Modell', allowed)}${select('mode', 'Aktion', [
              ['chat', 'Chat'],
              ['generate', 'Text erzeugen'],
              ['load', 'Laden'],
              ['unload', 'Entladen'],
            ])}</div>
    ${area('prompt', 'Eingabe')}<small>Ein gemeinsamer Ausführungsplatz für lokale Modelle. ${h(state.config.ollama)}</small>`,
            'Ausführen'
          ) + '<div id="ollamaResult"></div>'
        : 'Kein freigegebenes Modell verfügbar.'
    )
  )}${catalog}</div>`;
}
export function pageBody(page, state, opt, project) {
  const tasks = reverse(state.tasks);
  switch (page) {
    case 'home':
      return dashboardPage(state, project);
    case 'bot':
      return `<div class="split">${agentsPage(state, false)}${panel(
        'Schnittstellen',
        pad(
          Object.entries(state.health)
            .map(
              ([k, a]) =>
                `<div><div class="spread"><b>${h(k)}</b>${a.online ? flag('Verbunden', 'green') : flag('Offline')}</div><small>${h(a.version || 'Version unbekannt')} · ${time(a.checked)} · ${a.latency} ms</small>
      ${a.reason ? `<details><summary>Diagnose</summary>${code(a.reason)}</details>` : ''}</div>`
            )
            .join('') +
            '<p class="muted">Die Statusprüfung sendet keine Testprompts. Ein bereit gemeldetes Profil kann weiterhin an Anbieterlimits scheitern.</p>'
        )
      )}</div>`;
    case 'folder':
      return `<div class="tiles">${
        state.projects
          .map((p) =>
            panel(
              h(p.name),
              pad(`${statusProject(p)}${kv([
                ['Verzeichnis', p.root],
                ['Branch', p.branch],
                ['Lokal', p.dirty == null ? '–' : fmt(p.dirty) + ' Änderungen'],
                ['Geprüft', date(p.checked)],
              ])}<div class="actions">
      ${btn('project-detail', 'Details', 'folder', p.id)}${!p.archived ? btn('choose-project', 'Zum Dashboard', 'arrow', p.id) : ''}</div>`)
            )
          )
          .join('') || empty('Noch kein Projekt registriert.')
      }</div>`;
    case 'task':
      return panel(
        'Arbeitsliste',
        pad(
          `<div class="toolbar" id="taskFilter">${choose('project', state.projects, 'Alle Projekte', opt.project)}${choose('status', [...new Set(tasks.map((t) => t.status))], 'Alle Status', opt.status)}<input type="search" name="q" aria-label="Aufgaben suchen" placeholder="Aufgaben suchen …" value="${h(opt.q)}"></div>`
        ) + '<div id="taskRows"></div>'
      );
    case 'session':
      return `<div class="page">${sessionRows(state)}</div>`;
    case 'migrate':
      return migrationPage(state, opt);
    case 'ollama':
    case 'model':
      return modelPage(state, page === 'ollama');
    case 'workflow':
      return `<div class="page">${panel('Entwicklungsablauf', pad('<p>Planung → Zuweisung → isolierte Umsetzung → Tests → unabhängiger Review → Korrektur oder manuelle Integration</p><p class="muted">Vorlagen legen Auftrag, Aufgabenart, Kriterien und Korrekturlimit fest. Pflichtprüfungen bleiben aktiv.</p>'))}
      ${state.workflows.map((w) => panel(h(w.name), pad(h(w.goal)), `<div class="actions">${btn('task-form', 'Verwenden', 'play', w.id)}${iconBtn('remove-workflows', 'Entfernen', 'close', w.id)}</div>`)).join('')}</div>`;
    case 'review':
      return panel(
        'Prüfergebnisse',
        table(
          ['Aufgabe', 'Reviewer', 'Befund', 'Korrekturen', 'Details'],
          tasks
            .filter((t) => t.review || t.status === 'review')
            .map((t) => [
              h(t.title),
              named(state.agents, t.review?.agent || t.reviewing?.id),
              h(t.review?.findings || 'Prüfung läuft'),
              fmt(t.corrections),
              taskActions(t),
            ])
        )
      );
    case 'git':
      return `<div class="page">${panel(
        'Arbeitskopien',
        table(
          ['Projekt', 'Branch', 'Lokaler Stand', 'Ziel', 'Aktion'],
          state.projects.map((p) => [
            h(p.name),
            h(p.branch),
            p.dirty === 0 ? 'Sauber' : fmt(p.dirty) + ' Änderungen',
            h(p.integration),
            btn('project-check', 'Prüfen', 'refresh', p.id),
          ])
        )
      )}
      ${panel(
        'Worktrees',
        table(
          ['Aufgabe', 'Pfad', 'Branch', 'Status', 'Aktion'],
          tasks
            .filter((t) => t.tree)
            .map((t) => [h(t.title), h(t.tree.dir), h(t.tree.branch), flag(t.status), taskActions(t)])
        )
      )}</div>`;
    case 'book':
      return panel(
        'Projektwissen',
        reverse(state.memory)
          .map((n) =>
            pad(`<div class="spread"><b>${named(state.projects, n.project)}</b>${btn('pin', n.pinned ? 'Aus Kontext lösen' : 'Als Kontext nutzen', 'book', n.id)}</div>
      <p class="long">${h(n.text)}</p><small>${date(n.time)} · ${h(n.head?.slice(0, 7))} ${find(state.projects, n.project)?.head !== n.head ? '· Stand geändert' : ''}</small>`)
          )
          .join('') || empty('Noch keine Notizen. Angeheftete Einträge fließen in neue Anfragen ein.')
      );
    case 'tools':
      return `<div class="page">${panel(
        'Freigegebene Werkzeuge',
        table(
          ['Werkzeug', 'Verwendung'],
          [
            ['Git', 'Status, Worktree, Diff, Commit und lokale Integration'],
            ['Node.js', 'Syntaxprüfung ohne Ausführung des erzeugten Codes'],
            ['Datenprüfung', 'JSON-Vergleich und Textregeln'],
            ['Ollama', 'Lokale HTTP-Anfragen an freigegebene Modelle'],
          ]
        )
      )}
      ${panel(
        'MCP über Standardein- und -ausgabe',
        pad(
          '<p>Die optionale Brücke wird vom lokalen Client mit einer festen Projekt-ID gestartet. Sie kann Informationen lesen und Analyseentwürfe anlegen.</p>' +
            code('node tools/mcp.js ' + (project || state.projects[0]?.id || 'PROJEKT-ID')) +
            state.mcp
              .map(
                (t) =>
                  `<details><summary>${h(t.name)}</summary><p>${h(t.description)}</p>${code(t)}</details>`
              )
              .join('')
        )
      )}</div>`;
    case 'monitor':
      return resourcesPage(state, false);
    case 'stats':
      return `<div class="page">${panel(
        'Erfasste Aufgaben je Profil',
        table(
          ['Profil', 'Gesamt', 'Erledigt', 'Blockiert', 'Korrekturen', 'Mit Tests'],
          Object.entries(state.stats).map(([id, x]) => [
            named(state.agents, id),
            x.total,
            x.done,
            x.blocked,
            x.corrections,
            x.tests,
          ])
        )
      )}
      ${panel(
        'Modellantworten',
        table(
          ['Profil', 'Modell', 'Antworten', 'Mittlere Laufzeit'],
          state.models.map((r) => [
            named(state.agents, r.agent),
            h(r.model),
            fmt(r.replies),
            fmt(r.average / 1000) + ' s',
          ])
        )
      )}</div>`;
    case 'log':
    case 'activity':
    case 'chat':
    case 'replay':
      return eventPage(state, opt, page);
    case 'settings':
      return settingsPage(state);
    case 'theme':
      return theme.editor(state);
  }
}
export function eventContent(e, mode = 'simple') {
  const p = e.payload || {};
  if (mode === 'raw') return code(e);
  if (mode === 'technical') return code(p);
  const msg = p.prompt ?? p.raw ?? p.text ?? p.review?.findings ?? p.error ?? p.answer;
  const content = p.diff
    ? `<pre class="diff">${p.diff
        .split('\n')
        .map(
          (line) =>
            `<span class="${line.startsWith('+') ? 'plus' : line.startsWith('-') ? 'minus' : ''}">${h(line)}</span>`
        )
        .join('')}</pre>`
    : e.type === 'COMMAND_OUTPUT'
      ? `<pre class="terminal">${h(p.stdout)}${h(p.stderr)}</pre>`
      : p.results
        ? table(
            ['Prüfung', 'Ergebnis'],
            p.results.map((r) => [h(r.name), r.ok ? flag('Bestanden', 'green') : h(r.error)])
          )
        : msg != null
          ? `<p class="long">${h(msg)}</p>`
          : code(p);
  return `<div class="formstack"><small>${h([date(e.time), e.type, e.sender, e.recipient ? '→ ' + e.recipient : null, e.task].filter(Boolean).join(' · '))}</small>${content}
    ${e.redacted ? '<small>Zugangsdaten wurden redigiert.</small>' : ''}</div>`;
}
