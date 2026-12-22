import { icon } from './icons.js';
import {
  h,
  find,
  pages,
  btn,
  iconBtn,
  sidebar,
  top,
  heading,
  eventRows,
  conversation,
  taskRows,
  agentDetail,
  projectDetail,
  taskDetail,
  code,
  empty,
} from './view.js';
import { pageBody, inventoryRows, eventContent } from './pages.js';
import { editor, values, select, form, input } from './forms.js';
import * as theme from './theme.js';

const $ = (q) => document.querySelector(q);
const dialog = $('#dialog');
let state,
  page,
  opt = {},
  project = localStorage.getItem('project'),
  feed,
  seq = 0,
  connected = false,
  refreshTimer,
  toastTimer,
  load = 0;
let inventory,
  detail,
  replay = [],
  index = 0,
  playTimer,
  searchTimer,
  request = 0;
const eventsPages = ['activity', 'log', 'chat', 'replay'];
const error = (e) => toast(e.message || String(e), true);
function toast(msg, bad = false) {
  if (dialog.open && bad) {
    $('#dialog .errorbox').textContent = msg;
    return;
  }
  $('#toast').textContent = msg;
  $('#toast').className = 'show' + (bad ? ' red' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').className = ''), bad ? 7200 : 3200);
}
async function api(route, body) {
  const init =
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Nexus': '1' },
          body: JSON.stringify(body),
        };
  const res = await fetch('/api/' + route, init);
  const x = await res.json();
  if (!res.ok) throw Error(x.error || 'Serverfehler ' + res.status);
  return x;
}
function status() {
  const el = $('#live');
  if (!el) return;
  el.className = 'live' + (connected ? ' connected' : '');
  el.innerHTML = '<i></i>' + (connected ? 'Live verbunden' : 'Verbinde …');
}
async function refresh(force = false) {
  const token = ++load;
  const next = await api('state');
  if (token !== load) return;
  state = next;
  if (force) render();
  else {
    if (state.stopped !== !!$('#top [data-action=unlock]')) {
      $('#top').innerHTML = top(page, state);
      status();
    }
    if (eventsPages.includes(page)) {
      if (page !== 'replay' && !opt.before) await loadEvents();
      return;
    }
    if (page === 'task') {
      updateTasks();
      return;
    }
    if (
      !['settings', 'theme', 'migrate', 'ollama'].includes(page) &&
      !document.activeElement?.closest('main form')
    )
      render();
  }
}
function connect() {
  feed?.close();
  feed = new EventSource('/api/stream?after=' + seq);
  feed.onopen = () => {
    connected = true;
    status();
  };
  feed.onerror = () => {
    connected = false;
    status();
  };
  feed.addEventListener('gap', () => {
    feed.close();
    toast('Ereignislücke erkannt. Sequenz wird neu geladen.', true);
    refresh(true)
      .then(() => {
        seq = state.seq;
        connect();
      })
      .catch(error);
  });
  feed.onmessage = (ev) => {
    const item = JSON.parse(ev.data);
    if (item.seq <= seq) return;
    if (item.seq !== seq + 1) {
      connect();
      return;
    }
    seq = item.seq;
    if (
      state.settings.notify &&
      window.Notification?.permission === 'granted' &&
      ['TASK_COMPLETED', 'SESSION_COMPLETED', 'TASK_BLOCKED'].includes(item.type)
    )
      new Notification('NEXUS', { body: item.title });
    if (!refreshTimer)
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        refresh().catch(error);
      }, 350);
  };
}
function render() {
  const nav = $('#main-sidebar nav');
  const scroll = nav?.scrollTop || 0,
    open = nav?.querySelector('details')?.open;
  $('#main-sidebar').innerHTML = sidebar(page, state);
  if (open) $('#main-sidebar nav details').open = true;
  $('#main-sidebar nav').scrollTop = scroll;
  $('#top').innerHTML = top(page, state);
  status();
  $('#content').innerHTML = heading(page, state) + pageBody(page, state, opt, project);
  document.title = pages[page] + ' · NEXUS';
  if (page === 'theme') theme.bind(state, api, toast);
  if (page === 'task') updateTasks();
  if (page === 'migrate' && state.migrations.length) loadInventory().catch(error);
  if (eventsPages.includes(page)) loadEvents().catch(error);
}
function route() {
  const next = location.hash.slice(1);
  return Object.hasOwn(pages, next) ? next : 'home';
}
let nextOpt;
function navigate(to, args = {}) {
  dialog.close();
  document.body.classList.remove('menu');
  nextOpt = args;
  if (location.hash === '#' + to) changePage();
  else location.hash = to;
}
function changePage() {
  if (!state) return;
  if (location.hash === '#content') {
    $('#content').focus();
    return;
  }
  dialog.close();
  document.body.classList.remove('menu');
  clearTimeout(playTimer);
  clearTimeout(searchTimer);
  if (page === 'theme') theme.apply(theme.current());
  page = route();
  opt = nextOpt || {};
  nextOpt = null;
  render();
  window.scrollTo(0, 0);
}
function modal(title, body, wide = false) {
  dialog.className = wide ? 'wide' : '';
  dialog.innerHTML = `<div class="panelhead"><h2>${h(title)}</h2><div class="actions">${state.active.length && !state.stopped ? btn('emergency', 'Not-Aus', 'stop', '', 'danger') : ''}${iconBtn('close', 'Schließen', 'close')}</div></div>
    <div class="pad dialogbody"><div class="errorbox" role="alert"></div>${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('input:not([type=hidden]),textarea')?.focus({ preventScroll: true });
  policy();
}
function policy() {
  const el = $('#policy');
  if (!el) return;
  const f = el.closest('form'),
    p =
      find(
        state.projects,
        f.elements.project?.value ||
          find(state.migrations, f.dataset.id)?.project ||
          find(state.tasks, f.dataset.id)?.project ||
          project
      ) || state.projects[0];
  const write = f.elements.kind?.value === 'implementation';
  if ($('#fileOptions')) $('#fileOptions').hidden = !write;
  el.textContent = p
    ? [
        p.localOnly || f.elements.localOnly?.checked
          ? 'Nur lokale Modelle'
          : 'Lokale und freigegebene Abo-CLIs',
        p.readOnly ? 'Nur Analyse' : write ? 'Isolierter Worktree' : 'Keine Änderungen',
        p.dirty ? formatDirty(p.dirty) : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
}
function formatDirty(n) {
  return n + ' lokale Änderungen';
}
function updateTasks() {
  if (!$('#taskRows')) return;
  $('#taskRows').innerHTML = taskRows(
    state.tasks
      .slice()
      .reverse()
      .filter(
        (t) =>
          (!opt.status || opt.status === t.status) &&
          (!opt.project || opt.project === t.project) &&
          (!opt.q || [t.goal, t.title, t.id].join(' ').toLowerCase().includes(opt.q.toLowerCase()))
      ),
    state
  );
}
async function loadInventory() {
  const id = opt.migration || state.migrations[0]?.id;
  if (!id) return;
  const token = ++request;
  const data = await api('inventory?' + new URLSearchParams({ ...opt, id }));
  if (token !== request || !$('#inventoryRows')) return;
  inventory = data;
  $('#inventoryRows').innerHTML = inventoryRows(data, opt);
}
async function loadEvents() {
  const token = ++request;
  const args = { ...opt };
  if (page === 'chat') args.group = 'chat';
  if (page === 'replay') args.asc = '1';
  const events = await api('events?' + new URLSearchParams({ ...args, limit: 80 }));
  if (token !== request || !$('#eventRows')) return;
  const older =
    events.length === 80
      ? btn('older', page === 'replay' ? 'Weitere' : 'Ältere Ereignisse', 'arrow', events.at(-1).seq)
      : '';
  const first =
    opt.before || opt.after ? btn('latest', page === 'replay' ? 'Zum Anfang' : 'Neueste', 'refresh') : '';
  $('#eventRows').innerHTML =
    (page === 'chat' ? conversation(events, state) : eventRows(events, { state })) +
    (older || first ? `<div class="pad actions">${first}${older}</div>` : '');
  if (page === 'replay') {
    clearTimeout(playTimer);
    replay = events;
    index = 0;
    $('#seek').max = Math.max(0, events.length - 1);
    $('#seek').value = 0;
    await showReplay(false);
  }
}
async function showReplay(play) {
  if (!replay.length || !$('#seek')) return;
  const e = await api('event?seq=' + replay[index].seq);
  if (!$('#seek')) return;
  $('#replayEvent').innerHTML = `<b>${h(e.title)}</b>${eventContent(e)}`;
  $('#seek').value = index;
  if (play && index < replay.length - 1) {
    const delay = (Date.parse(replay[index + 1].time) - Date.parse(e.time)) / Number($('#speed').value);
    playTimer = setTimeout(
      () => {
        index++;
        showReplay(true).catch(error);
      },
      Math.max(delay, 100)
    );
  }
}
function showEvent(mode) {
  modal(
    '#' + detail.seq + ' · ' + detail.title,
    `<div class="tabs">${[
      ['simple', 'Übersicht'],
      ['technical', 'Technisch'],
      ['raw', 'Originalereignis'],
    ]
      .map(([k, v]) => btn('event-mode', v, '', k, k === mode ? 'chosen' : ''))
      .join('')}</div>
    ${eventContent(detail, mode)}${detail.task ? btn('task-detail', 'Aufgabe öffnen', 'task', detail.task) : ''}`,
    true
  );
}
function search() {
  modal(
    'Suchen',
    '<input id="quick" type="search" aria-label="Suche" placeholder="Bereich, Projekt oder Aufgabe …"><div id="matches"></div>'
  );
  const run = () => {
    const q = $('#quick').value.toLowerCase();
    const rows = [
      ...Object.entries(pages).map(([id, title]) => ['goto', title, id, id]),
      ...state.projects.map((p) => ['project-detail', p.name, 'folder', p.id]),
      ...state.agents.map((a) => ['agent-detail', a.name, 'bot', a.id]),
      ...state.tasks.map((t) => ['task-detail', t.title, 'task', t.id]),
    ];
    $('#matches').innerHTML =
      rows
        .filter((x) => x[1].toLowerCase().includes(q))
        .slice(0, 20)
        .map(([act, title, ic, id]) => btn(act, title, ic, id, 'row'))
        .join('') || empty('Keine Treffer.');
  };
  $('#quick').oninput = run;
  $('#quick').onkeydown = (ev) => {
    if (ev.key === 'Enter') $('#matches button')?.click();
  };
  run();
}
async function action(op, id) {
  const item = (k) => find(state[k], id);
  if (op.endsWith('-form')) {
    const type = op.replace('-form', '');
    return modal(...editor(type, id, state, project));
  }
  switch (op) {
    case 'menu':
      document.body.classList.toggle('menu');
      return;
    case 'close':
      dialog.close();
      return;
    case 'goto':
      return navigate(id);
    case 'search':
      return search();
    case 'switch':
      return navigate('folder');
    case 'choose-project':
      localStorage.setItem('project', id);
      project = id;
      navigate('home');
      return;
    case 'agent-detail':
      return modal(item('agents').name, agentDetail(item('agents'), state));
    case 'task-detail':
      return modal(item('tasks').title, taskDetail(item('tasks'), state), true);
    case 'project-detail':
      return modal(item('projects').name, projectDetail(item('projects'), state));
    case 'item-detail':
      return modal(inventory.rows[id].source, code(inventory.rows[id]), true);
    case 'event-detail':
      detail = await api('event?seq=' + id);
      return showEvent('simple');
    case 'event-mode':
      return showEvent(id);
    case 'task-log':
      return navigate('log', { task: id });
    case 'agent-log':
      return navigate('log', { agent: id });
    case 'session-log':
      return navigate('log', { session: id });
    case 'session-replay':
      return navigate('replay', { session: id });
    case 'inv-next':
      opt.offset = (opt.offset || 0) + 80;
      return loadInventory();
    case 'inv-prev':
      opt.offset = Math.max(0, opt.offset - 80);
      return loadInventory();
    case 'clear-filters':
      opt = {};
      return render();
    case 'older':
      opt[page === 'replay' ? 'after' : 'before'] = id;
      return loadEvents();
    case 'latest':
      delete opt.before;
      delete opt.after;
      return loadEvents();
    case 'replay-play':
      clearTimeout(playTimer);
      return showReplay(true);
    case 'replay-pause':
      clearTimeout(playTimer);
      return;
    case 'session-resume':
      return modal(
        'Sitzung fortsetzen',
        form(
          'session-control',
          '<input type="hidden" name="action" value="resume">' +
            select(
              'lead',
              'Leitung',
              state.agents.filter(
                (a) => a.roles.includes('lead') && (!item('sessions').localOnly || a.adapter === 'ollama')
              ),
              item('sessions').lead
            ) +
            input(
              'minutes',
              'Neues Minutenbudget (leer lässt die bestehende Frist bestehen)',
              '',
              'number',
              'min="1" max="480"'
            ),
          'Fortsetzen',
          id
        )
      );
  }
  const questions = {
    unlock: 'Not-Aus entriegeln? Aufträge bleiben pausiert.',
    integrate: 'Den überprüften Stand in den lokalen Integrationsbranch übernehmen?',
    cancel: 'Auftrag abbrechen? Der Worktree bleibt erhalten.',
    'session-cancel': 'Diese Sitzung und alle laufenden Aufgaben beenden?',
    queue: 'Auftrag mit der gewählten Konfiguration ausführen?',
    archive: 'Projektstatus ändern? Alle Dateien bleiben erhalten.',
  };
  if (questions[op] && !confirm(questions[op])) return;
  const args = { id };
  if (op.startsWith('remove-')) {
    if (!confirm('Diesen Eintrag aus NEXUS entfernen? Der Verlauf und lokale Dateien bleiben erhalten.'))
      return;
    args.kind = op.slice(7);
    op = 'remove';
  }
  if (op === 'run-tests') {
    const t = item('tasks'),
      p = find(state.projects, t.project);
    if (
      !confirm(
        'Geprüften Stand ausführen?\n' +
          t.snapshot.digest +
          '\n' +
          p.nodeTests.join('\n') +
          '\nNur vertrauenswürdigen Code starten. Netzwerkzugriff ist technisch möglich.'
      )
    )
      return;
    args.digest = t.snapshot.digest;
  }
  if (op === 'project-check') op = 'project';
  if (op === 'agent-toggle') {
    op = 'agent';
    args.enabled = !item('agents').enabled;
  }
  if (op.startsWith('session-')) {
    args.action = op.split('-')[1];
    op = 'session-control';
  }
  const out = await api(op, args);
  dialog.close();
  await refresh(true);
  toast(
    op === 'verify'
      ? out.count + ' Ereignisse geprüft'
      : op === 'backup'
        ? 'Sicherung erstellt · ' + out.file
        : op === 'emergency'
          ? 'Not-Aus aktiv'
          : 'Aktion abgeschlossen'
  );
}
async function submit(f) {
  const op = f.dataset.op;
  const data = values(f, state);
  if (op === 'settings' && data.notify) {
    if (!window.Notification || (await Notification.requestPermission()) !== 'granted')
      throw Error('Browserbenachrichtigungen sind gesperrt.');
  }
  const result = await api(op, data);
  if (op === 'ollama') {
    $('#ollamaResult').innerHTML = code(result);
    toast('Ollama-Anfrage beendet');
    return;
  }
  dialog.close();
  await refresh(true);
  if (op === 'task') {
    navigate('task');
    toast('Entwurf gespeichert. Öffne die Aufgabe zur Freigabe.');
  } else if (op === 'session') {
    navigate('session');
    toast('Planung gestartet');
  } else if (op === 'project' || op === 'provision') {
    project = result.id;
    localStorage.setItem('project', project);
    navigate('folder');
  } else toast('Gespeichert');
}
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const button = f.querySelector('[type=submit]');
  if (button.disabled) return;
  button.disabled = true;
  const label = button.textContent;
  button.textContent = 'Wird verarbeitet …';
  if (dialog.open) $('#dialog .errorbox').textContent = '';
  try {
    await submit(f);
  } catch (err) {
    error(err);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) {
    if (e.target.closest('aside a')) document.body.classList.remove('menu');
    return;
  }
  b.disabled = true;
  try {
    await action(b.dataset.action, b.dataset.id || '');
  } catch (err) {
    error(err);
  } finally {
    b.disabled = false;
  }
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (dialog.open) {
    policy();
    if (el.name === 'package') {
      const m = find(state.migrations, el.form.dataset.id);
      el.form.elements.goal.value =
        m.packages[el.value].join('\n') + '\nInventar ' + JSON.stringify(m.inventory?.counts);
    }
    if (el.name === 'project' && el.form.elements.autonomy) {
      const p = find(state.projects, el.value);
      el.form.elements.autonomy.value = Math.max(
        el.form.dataset.op === 'session' ? 1 : 0,
        p?.autonomy ?? state.settings.autonomy
      );
    }
  } else if (el.name === 'migration') {
    opt = { migration: el.value };
    render();
  }
});
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.id === 'seek') {
    clearTimeout(playTimer);
    index = Number(el.value);
    showReplay(false).catch(error);
    return;
  }
  const filter = el.closest('#taskFilter,#eventFilter,#inventoryFilter');
  if (!filter) return;
  opt[el.name] = el.value;
  delete opt.before;
  delete opt.after;
  delete opt.offset;
  if (filter.id === 'taskFilter') return updateTasks();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    (filter.id === 'eventFilter' ? loadEvents() : loadInventory()).catch(error);
  }, 220);
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.altKey && e.code === 'Period' && state) {
    e.preventDefault();
    action('emergency', '').catch(error);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && state) {
    e.preventDefault();
    search();
  }
  if (e.key === 'Escape') document.body.classList.remove('menu');
});
window.addEventListener('hashchange', changePage);
async function boot() {
  theme.apply(theme.current());
  if (location.hash.startsWith('#access=')) {
    const key = location.hash.slice(8);
    history.replaceState(null, '', '/');
    await api('login', { key });
  }
  state = await api('state');
  seq = state.seq;
  changePage();
  connect();
  setInterval(() => {
    if (!document.hidden && connected && ['home', 'monitor'].includes(page) && !dialog.open)
      refresh().catch(error);
  }, 12000);
}
boot().catch((err) => {
  $('#content').innerHTML =
    `<div class="panel"><div class="pad formstack"><h1>NEXUS</h1><p>${h(err.message)}</p><p class="muted">Öffne start.cmd erneut, um einen gültigen Zugang für diesen Browser zu erhalten.</p></div></div>`;
});
