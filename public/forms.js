import { h, l, find, btn, kv, panel } from './view.js';
export const input = (key, title, value = '', type = 'text', extra = '') =>
  `<label>${h(title)}<input name="${key}" type="${type}" value="${h(value)}" ${extra}></label>`;
export const area = (key, title, value = '', required = false, rows = 3) =>
  `<label>${h(title)}<textarea name="${key}" rows="${rows}" ${required ? 'required' : ''}>${h(value)}</textarea></label>`;
export const toggle = (key, title, value) =>
  `<label class="checkline"><input type="checkbox" name="${key}" ${value ? 'checked' : ''}>${h(title)}</label>`;
export const options = (list, value) =>
  list
    .map((x) => {
      const [k, v] = Array.isArray(x) ? x : typeof x === 'object' ? [x.id, x.name || x.title] : [x, l(x)];
      return `<option value="${h(k)}" ${String(value) === String(k) ? 'selected' : ''}>${h(v)}</option>`;
    })
    .join('');
export const select = (key, title, list, value = '') =>
  `<label>${h(title)}<select name="${key}">${options(list, value)}</select></label>`;
const num = (key, title, value, min, max) =>
  input(key, title, value, 'number', `required min="${min}" max="${max}"`);
const fields = (...items) => `<div class="fields">${items.join('')}</div>`;
const more = (title, ...inputs) =>
  `<details><summary>${h(title)}</summary><div class="formstack">${inputs.join('')}</div></details>`;
const sect = (title, ...items) => `<fieldset><legend>${h(title)}</legend>${items.join('')}</fieldset>`;
export const form = (
  op,
  html,
  submit = 'Speichern',
  id = '',
  extra = ''
) => `<form data-op="${op}" data-id="${h(id)}">${html}
  <div class="actions submit">${extra}<button class="primary" type="submit">${h(submit)}</button></div></form>`;
const auto = ['', 'Automatisch'];
const kinds = ['analysis', 'documentation', 'implementation', 'security'];
const levels = [
  [0, '0 · Manuell'],
  [1, '1 · Assistiert'],
  [2, '2 · Beaufsichtigt'],
  [3, '3 · Autonom im Auftrag'],
];
const efforts = ['auto', 'low', 'medium', 'high'];
const lines = (v) => v?.join('\n') || '';
export function editor(type, key, state, project) {
  const d = state.settings,
    projects = state.projects.filter((p) => !p.archived && !p.unavailable);
  const target = find(projects, project) || projects[0];
  const leads = state.agents.filter((a) => a.roles.includes('lead'));
  const all = state.agents;
  const projectChooser = () => select('project', 'Projekt', projects, target?.id);
  if (['session', 'task', 'edit', 'memory', 'migration'].includes(type) && !projects.length)
    return ['Projekt erforderlich', 'Bitte zuerst ein verfügbares Repository registrieren.'];
  if (['session', 'task', 'edit'].includes(type)) {
    const session = type === 'session',
      edit = type === 'edit';
    const selected = edit ? find(state.tasks, key) : null;
    const preset = find(state.workflows, key);
    const migration = find(state.migrations, key);
    const t = selected || preset || {};
    const data = migration ? migration.packages.map((x, i) => [String(i), x[0]]) : [];
    const goal = migration
      ? migration.packages[0].join('\n') + '\nInventar ' + JSON.stringify(migration.inventory?.counts)
      : t.goal;
    const modelList = state.health.ollama?.models?.filter((m) => m.allowed).map((m) => m.id) || [];
    return [
      edit ? 'Aufgabe bearbeiten' : session ? 'Sitzung planen' : 'Neue Aufgabe',
      form(
        type,
        [
          !edit && !migration ? projectChooser() : '',
          migration ? select('package', 'Arbeitspaket', data) : '',
          !session ? input('title', 'Titel (optional)', selected?.title || preset?.name || '') : '',
          area('goal', session ? 'Sitzungsziel' : 'Auftrag', goal, true, 4),
          fields(
            migration ? '' : select('kind', 'Aufgabenart', edit ? [t.kind] : kinds, t.kind),
            num(
              'minutes',
              edit ? 'Neues Budget in Minuten' : 'Zeitbudget in Minuten',
              t.minutes || d.sessionMinutes,
              1,
              480
            )
          ),
          area('criteria', 'Abnahmekriterien', t.criteria || '', false, 2),
          !edit
            ? `<div id="fileOptions" ${t.kind === 'implementation' ? '' : 'hidden'}>${sect('Isolierte Dateiänderungen', area('files', 'Freigegebene Zielpfade, eine Datei je Zeile'), area('checks', 'Zusätzliche Prüfregeln als JSON', '[]', false, 2), '<small>Beispiel für einen vollständigen JSON-Vergleich</small><code>[{"path":"data.json","type":"json","expected":{"version":2}}]</code>')}</div>`
            : '',
          session
            ? fields(
                select('lead', 'Leitung', [['', 'Projektvorgabe'], ...leads]),
                select(
                  'autonomy',
                  'Autonomie',
                  levels.slice(1),
                  migration ? 2 : Math.max(target.autonomy ?? d.autonomy, 1)
                )
              )
            : fields(
                num('priority', 'Priorität', t.priority ?? 50, 0, 100),
                select('autonomy', 'Autonomie', levels, t.autonomy ?? target.autonomy ?? d.autonomy)
              ),
          more(
            'Zuweisung und Kontext',
            fields(
              select(
                'agent',
                'Ausführung',
                [auto, ...all.filter((a) => a.roles.includes('worker'))],
                t.agent || find(all, key)?.id
              ),
              select(
                'reviewer',
                'Unabhängiger Review',
                [auto, ...all.filter((a) => a.roles.includes('review'))],
                t.reviewer
              )
            ),
            session
              ? select('effort', 'Intensität für alle Rollen', efforts)
              : fields(
                  select('model', 'Ollama-Modell', [auto, ...modelList], t.model),
                  select('effort', 'Intensität', efforts, t.effort)
                ),
            session
              ? ''
              : num('maxCorrections', 'Korrekturschleifen', t.maxCorrections ?? d.corrections, 0, 5),
            !edit ? area('context', 'Kontextdateien im Projekt, ein Pfad je Zeile') : '',
            !edit && !session
              ? select('dependency', 'Abhängig von', [
                  ['', 'Keine'],
                  ...state.tasks.filter((t) => t.project === target.id),
                ])
              : ''
          ),
          session
            ? toggle(
                'localOnly',
                'Diese Sitzung auf lokale Modelle beschränken',
                !!(migration || target.localOnly)
              )
            : '',
          `<small id="policy"></small>`,
          session
            ? '<p class="notice info">Die Leitung plant sofort. Ab Stufe 3 starten freigegebene Arbeitspakete automatisch. Die lokale Integration erfolgt separat.</p>'
            : '<small>Der Entwurf führt noch keine Modellanfrage aus.</small>',
        ].join(''),
        edit ? 'Änderungen speichern' : session ? 'Planung starten' : 'Entwurf speichern',
        selected?.id || migration?.id
      ),
    ];
  }
  if (type === 'provision') {
    return [
      'Neues Projekt',
      form(
        type,
        [
          input('name', 'Name', '', 'text', 'required'),
          input(
            'slug',
            'Neuer Ordnername',
            '',
            'text',
            'pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{0,62}" required'
          ),
          select('mode', 'Verfahren', [
            ['new', 'Neues Git-Repository'],
            ['clone', 'Lokale Kopie oder GitHub-HTTPS klonen'],
          ]),
          input('source', 'Nur für Klonen · lokaler Repository-Pfad oder GitHub-URL'),
          `<small>Zielverzeichnis ${h(state.workspace)}. Vorhandene Ordner werden abgewiesen. Klone starten im Analysemodus. Nur eigene vertrauenswürdige Projekte und URLs ohne Zugangsdaten verwenden.</small>`,
        ].join(''),
        'Anlegen'
      ),
    ];
  }
  if (type === 'project') {
    const p = find(state.projects, key) || {};
    return [
      key ? 'Projekt bearbeiten' : 'Projekt registrieren',
      form(
        type,
        [
          input('name', 'Name', p.name, 'text', 'required'),
          key
            ? kv([['Repository', p.root]])
            : input(
                'root',
                'Lokaler Git-Projektordner',
                '',
                'text',
                'required placeholder="F:\\MeinProjekt"'
              ),
          fields(
            select('lead', 'Leitung', leads, p.lead || d.lead),
            select('autonomy', 'Autonomie', levels, p.autonomy ?? d.autonomy)
          ),
          !p.trusted
            ? area('rules', 'Regeln', p.rules) +
              area('protected', 'Geschützte Pfade, ein Eintrag je Zeile', lines(p.protected)) +
              toggle('readOnly', 'Nur Analyse zulassen', p.readOnly ?? true)
            : '<small>Das konfigurierte Migrationsprofil schützt dieses Projekt vor Schreibaufträgen.</small>',
          !p.trusted
            ? more(
                'Verbindliche Projekttests',
                area('nodeTests', 'Ein Testpfad je Zeile, etwa tests/inventory.test.js', lines(p.nodeTests)),
                '<small>Start nach Review und gesonderter Bestätigung. Nur vertrauenswürdige Projekte ausführen.</small>'
              )
            : '',
          toggle('localOnly', 'Nur lokale Modelle zulassen', p.localOnly ?? true),
          '<small>Nur eigene, vertrauenswürdige Git-Arbeitskopien registrieren. Bei freigegebenen Abo-CLIs können ausgewählte Inhalte an den Anbieter übertragen werden.</small>',
        ].join(''),
        'Speichern',
        key
      ),
    ];
  }
  if (type === 'agent') {
    const a = find(all, key) || {};
    return [
      key ? 'Profil bearbeiten' : 'Agent hinzufügen',
      form(
        type,
        [
          input('name', 'Profilname', a.name, 'text', 'required'),
          input('description', 'Spezialisierung', a.description),
          fields(
            select('adapter', 'Adapter', ['ollama', 'codex', 'claude', 'gemini'], a.adapter),
            num('priority', 'Priorität', a.priority ?? 70, 0, 100)
          ),
          input(
            'model',
            'Modell-ID (CLI-Standard bei leerem Feld)',
            a.model || find(state.health.ollama?.models || [], key)?.id
          ),
          input(
            'roles',
            'Rollen, durch Komma getrennt',
            (a.roles || ['worker']).join(', '),
            'text',
            'required'
          ),
          '<small>Automatisch berücksichtigt werden lead, worker und review. Zusätzliche Rollen sind frei wählbar.</small>',
          input('skills', 'Aufgabenarten als Fähigkeiten', (a.skills || []).join(', ')),
          area('prompt', 'Rollenanweisung', a.prompt),
          toggle('enabled', 'Aktiviert', a.enabled ?? true),
        ].join(''),
        'Speichern',
        a.id
      ),
    ];
  }
  if (type === 'workflow')
    return [
      'Neuer Workflow',
      form(
        type,
        input('name', 'Name', '', 'text', 'required') +
          area('goal', 'Auftragsvorlage', '', true) +
          area('criteria', 'Prüfkriterien', '', true) +
          fields(
            select('kind', 'Aufgabenart', kinds),
            num('maxCorrections', 'Korrekturschleifen', d.corrections, 0, 5)
          )
      ),
    ];
  if (type === 'message') {
    const job = find(state.tasks, key);
    return [
      'Anweisung senden',
      form(
        type,
        select('project', 'Projekt', [['', 'Alle Projekte'], ...projects], job?.project || target?.id) +
          select('task', 'Aufgabe', [['', 'Alle Aufgaben'], ...state.tasks], key) +
          select('agent', 'Empfänger', [['', 'Alle Agenten'], ...all]) +
          area('text', 'Nachricht', '', true) +
          '<small>Die Anweisung fließt in die nächste passende Modellanfrage ein. Laufende Anfragen bleiben unverändert.</small>',
        'Senden'
      ),
    ];
  }
  if (type === 'reject')
    return [
      'Korrektur anfordern',
      form(type, area('text', 'Befund und gewünschte Änderung', '', true), 'Zurückgeben', key),
    ];
  if (type === 'memory')
    return [
      'Projektnotiz',
      form(
        type,
        projectChooser() +
          area('text', 'Inhalt und Quelle', '', true) +
          toggle('pinned', 'An Modellanfragen dieses Projekts anhängen', false)
      ),
    ];
  if (type === 'migration')
    return [
      'Migration anlegen',
      form(
        type,
        input('name', 'Bezeichnung', '', 'text', 'required') +
          projectChooser() +
          input('source', 'Quellverzeichnis', '', 'text', 'required') +
          area('strategy', 'Herkunftsregeln und Strategie', '', true) +
          area('exclusions', 'Ausgeschlossene Pfadteile, einer je Zeile') +
          '<small>Die Inventur neuer Quellen erfasst zunächst Dateinamen. Die Übernahme einzelner Dateien erfordert einen Herkunftsbeleg.</small>'
      ),
    ];
}
export function settingsPage(state) {
  const d = state.settings,
    c = state.config;
  const leads = state.agents.filter((a) => a.roles.includes('lead'));
  const settings = form(
    'settings',
    [
      sect(
        'Entwicklungsleitung',
        fields(
          select('lead', 'Orchestrator', leads, d.lead),
          select('fallback', 'Vertretung', leads, d.fallback)
        ),
        fields(
          select('autonomy', 'Autonomie', levels, d.autonomy),
          num('parallel', 'Parallele Aufgaben', d.parallel, 1, 5)
        )
      ),
      sect(
        'Sitzung und Qualität',
        fields(
          num('sessionMinutes', 'Minuten pro Sitzung', d.sessionMinutes, 1, 480),
          num('timeout', 'Timeout je Aufruf in Sekunden', d.timeout, 10, 3600),
          num('maxRetries', 'Automatische Alternativen', d.maxRetries, 0, 3),
          num('corrections', 'Maximale Korrekturen', d.corrections, 0, 5)
        )
      ),
      sect(
        'Lokale Modelle',
        fields(
          num('context', 'Kontextfenster', d.context, 2048, 32768),
          num('maxTokens', 'Maximale Ausgabetokens', d.maxTokens, 128, 8192),
          input('temperature', 'Temperatur', d.temperature, 'number', 'step=".05" min="0" max="1"'),
          num('minRAM', 'Freier RAM vor Aufruf (GB)', d.minRAM, 1, 32),
          select(
            'keepAlive',
            'Modell im Speicher halten',
            [[0, 'Nach Antwort entladen'], '1m', '2m', '5m', '10m'],
            d.keepAlive
          )
        )
      ),
      sect(
        'Intensität',
        fields(
          ...Object.entries(d.intensity).map(([k, v]) => select('intensity-' + k, l(k), efforts.slice(1), v))
        ),
        '<small>Bei Gemma 4 schaltet Hoch den Thinking-Modus ein. Niedrig und Mittel schalten ihn aus. Die CLI verwendet den Anbieterstandard.</small>'
      ),
      toggle('notify', 'Browserbenachrichtigungen bei Abschluss und Blockaden', d.notify),
    ].join(''),
    'Einstellungen speichern'
  );
  return `<div class="split">${panel('Steuerung', '<div class="pad">' + settings + '</div>')}<div class="column">
  ${panel(
    'Lokaler Betrieb',
    '<div class="pad formstack">' +
      kv([
        ['Server', c.host + ' · ' + c.port],
        ['Daten', c.data],
        ['Ollama', c.ollama],
        ['Modelle', c.allowedOllama.join(', ')],
        ['Berechnung', c.ollamaGPU === 0 ? 'CPU' : 'Automatisch'],
        ['Abo-CLI', c.allowSubscriptionCLI ? 'Mit Anmeldung' : 'Deaktiviert'],
        ['API-Schlüssel', 'Gesperrt'],
        ['Geschützt', c.protectedBranches.join(', ')],
        ['Nur Lesen', c.readOnlyRoots.join(', ')],
      ]) +
      '<small>Diese Sicherheits- und Startparameter werden in config/local.json gepflegt. Änderungen gelten nach dem Neustart.</small></div>'
  )}
  ${panel('Daten sichern', '<div class="pad formstack"><p class="muted">Die Sicherung enthält Zustände, Inventar und das vollständige Ereignisprotokoll. Worktrees separat sichern.</p>' + btn('backup', 'Sicherung anlegen', 'data') + btn('verify', 'Integrität prüfen', 'review') + '</div>')}
  </div></div>`;
}
export function values(form, state) {
  const data = Object.fromEntries(new FormData(form));
  for (const item of form.querySelectorAll('input[type=checkbox]')) data[item.name] = item.checked;
  for (const k of ['context', 'files', 'protected', 'exclusions', 'roles', 'skills', 'nodeTests']) {
    if (typeof data[k] === 'string')
      data[k] = data[k]
        .split(['skills', 'roles'].includes(k) ? ',' : /\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean);
  }
  const op = form.dataset.op;
  if (op === 'settings') {
    data.intensity = {};
    for (const k of Object.keys(data)) if (k.startsWith('intensity-')) data.intensity[k.slice(10)] = data[k];
  }
  if (['session', 'task'].includes(op)) {
    if (data.kind !== 'implementation') {
      delete data.files;
      delete data.checks;
    } else data.checks = JSON.parse(data.checks || '[]');
    if (data.dependency) data.depends = [data.dependency];
    if (op === 'session' && form.dataset.id) {
      data.migration = form.dataset.id;
      data.project = find(state.migrations, data.migration).project;
      data.kind = 'analysis';
    }
  } else if (form.dataset.id) data.id = form.dataset.id;
  return data;
}
