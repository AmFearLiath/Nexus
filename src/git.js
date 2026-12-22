import fs from 'node:fs';
import path from 'node:path';
import { run, executable } from './process.js';
import { check, clean, inside, directory, readText, resolveFile, sha, validPath } from './security.js';

const bin = executable('git');
const slash = (s) => s.replaceAll('\\', '/');
export async function git(cwd, args, opt = {}) {
  check(bin, 'Git fehlt');
  const nohooks = process.platform === 'win32' ? 'NUL' : '/dev/null';
  const envArgs = [
    '--no-optional-locks',
    '--literal-pathspecs',
    '-c',
    'core.hooksPath=' + nohooks,
    '-c',
    'core.fsmonitor=false',
    '-c',
    'core.autocrlf=false',
    '-c',
    'core.quotePath=false',
    '-c',
    'diff.external=',
    '-c',
    'submodule.recurse=false',
    '-c',
    'commit.gpgSign=false',
  ];
  if (opt.trusted) envArgs.push('-c', 'safe.directory=' + slash(cwd));
  const result = await run(bin, [...envArgs, ...args], { timeout: 60000, ...opt, cwd });
  return result.out.trimEnd();
}
export async function inspect(cwd, { trusted = false, signal } = {}) {
  const root = directory(cwd);
  const call = (...args) => git(root, args, { trusted, signal });
  const top = await call('rev-parse', '--show-toplevel');
  check(inside(top, root) && inside(root, top), 'Bitte das Stammverzeichnis des Repositorys wählen');
  const head = await call('rev-parse', 'HEAD');
  const branch = await call('branch', '--show-current');
  const remote = clean(
    await git(root, ['config', '--get', 'remote.origin.url'], { trusted, signal, allow: [1] })
  );
  const status = await call('status', '--porcelain=v1', '--untracked-files=normal');
  return {
    root,
    head,
    branch,
    remote,
    dirty: status ? status.split('\n').length : 0,
    checked: new Date().toISOString(),
  };
}
export function protectRoot(root, cfg, sources = []) {
  for (const d of [cfg.data, ...cfg.readOnlyRoots, ...sources]) {
    const real = fs.existsSync(d) ? fs.realpathSync.native(d) : path.resolve(d);
    check(!inside(real, root) && !inside(root, real), 'Geschützter Arbeitsbereich: ' + real);
  }
}
function branchAllowed(name, cfg) {
  check(
    /^nexus\/[a-z0-9][a-z0-9/_-]{0,80}$/i.test(name) &&
      !cfg.protectedBranches.some((x) => x.toLowerCase() === name.toLowerCase()),
    'Geschützter Branch'
  );
}
export async function provision(cfg, input, ctx) {
  const { slug, source, mode } = input;
  check(['new', 'clone'].includes(mode), 'Unbekannte Anlageart');
  check(
    typeof slug === 'string' && /^[a-z\d][a-z\d_-]{0,62}$/i.test(slug),
    'Ordnername ohne Pfad und Sonderzeichen erforderlich'
  );
  validPath(slug);
  protectRoot(cfg.workspace, cfg, ctx.sources);
  fs.mkdirSync(cfg.workspace, { recursive: true });
  const parent = directory(cfg.workspace);
  check(inside(parent, cfg.workspace) && inside(cfg.workspace, parent), 'Keine verknüpften Arbeitsordner');
  const target = path.join(parent, slug);
  protectRoot(target, cfg, ctx.sources);
  check(!fs.lstatSync(target, { throwIfNoEntry: false }), 'Zielordner bereits vorhanden');
  let url, protocol;
  if (mode === 'clone') {
    check(typeof source === 'string' && source, 'Quellrepository fehlt');
    if (/^https:\/\/github\.com\/[a-z0-9_-]+\/[a-z0-9_-][a-z0-9_.-]*$/i.test(source)) {
      protocol = 'https';
      url = source;
    } else {
      protocol = 'file';
      url = directory(source);
      protectRoot(url, cfg, ctx.sources);
      check(!inside(url, target), 'Ziel liegt im Quellrepository');
      await inspect(url, { signal: ctx.signal });
    }
    check(
      !cfg.profiles.some(
        (p) =>
          p.remote.replace(/\.git$/, '').toLowerCase() === url.replace(/\.git$/, '').toLowerCase() ||
          p.roots.some((r) => path.resolve(r).toLowerCase() === url.toLowerCase())
      ),
      'Bereits konfiguriertes Projekt nicht duplizieren'
    );
  }
  ctx.signal.throwIfAborted();
  fs.mkdirSync(target);
  const options = { signal: ctx.signal, log: ctx.log, timeout: 120000 };
  if (mode === 'clone') {
    await git(
      parent,
      [
        '-c',
        'protocol.allow=never',
        '-c',
        'protocol.' + protocol + '.allow=always',
        '-c',
        'credential.interactive=false',
        '-c',
        'http.followRedirects=false',
        'clone',
        '--no-local',
        '--no-hardlinks',
        '--no-recurse-submodules',
        '--',
        url,
        target,
      ],
      options
    );
  } else {
    await git(target, ['init', '-b', 'main'], options);
    await git(
      target,
      [
        '-c',
        'user.name=NEXUS',
        '-c',
        'user.email=nexus@localhost',
        'commit',
        '--allow-empty',
        '-m',
        'Initialer Projektstand',
      ],
      options
    );
  }
  return target;
}
export async function workspace(cfg, project, task, ctx) {
  const { signal, log, sources } = ctx;
  const root = directory(project.root);
  protectRoot(root, cfg, sources);
  check(!project.readOnly && !project.archived, 'Projekt nur für Analyse freigegeben');
  const info = await inspect(root, { signal });
  check(!info.dirty, 'Lokale Änderungen im Ziel. Schreibauftrag gesperrt.');
  check(!project.remote || info.remote === project.remote, 'Remote hat sich geändert');
  branchAllowed(project.integration, cfg);
  const base = (await git(root, ['branch', '--list', project.integration], { signal }))
    ? await git(root, ['rev-parse', 'refs/heads/' + project.integration], { signal })
    : info.head;
  const branch = 'nexus/task-' + task.id;
  branchAllowed(branch, cfg);
  const dir = path.join(cfg.work, task.id);
  if (task.tree) {
    check(
      task.tree.dir === dir && task.tree.branch === branch && task.tree.base === base,
      'Arbeitsbasis geändert'
    );
    await verifyTree(task, ctx);
    return task.tree;
  }
  check(!fs.existsSync(dir), 'Arbeitsverzeichnis existiert bereits. Manuelle Prüfung erforderlich.');
  fs.mkdirSync(cfg.work, { recursive: true });
  check(inside(directory(cfg.data), directory(cfg.work)), 'Worktree-Pfad gesperrt');
  // Ohne eigene package.json darf ein Projekt den Modultyp von NEXUS nicht erben.
  const boundary = path.join(cfg.work, 'package.json');
  if (!fs.existsSync(boundary)) fs.writeFileSync(boundary, '{"private":true}\n', { flag: 'wx' });
  await git(root, ['worktree', 'add', '-b', branch, dir, base], { signal, log });
  const tree = { dir, branch, base, original: info.head };
  log('WORKTREE_CREATED', branch, tree);
  return tree;
}
async function verifyTree(task, { signal }) {
  const { dir, branch, base } = task.tree;
  check(path.relative(directory(dir), dir) === '', 'Worktree verschoben');
  const args = { signal };
  check(
    (await git(dir, ['branch', '--show-current'], args)) === branch &&
      (await git(dir, ['rev-parse', 'HEAD'], args)) === base,
    'Branch oder Basis wurde gewechselt'
  );
  const staged = await git(dir, ['diff', '--cached', '--name-only', '--no-ext-diff', '-z'], args);
  check(
    staged
      .split('\0')
      .filter(Boolean)
      .every((s) => task.files.includes(s)),
    'Nicht freigegebene Änderung im Index'
  );
  const dirty = await git(dir, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], args);
  check(
    dirty
      .split('\0')
      .filter(Boolean)
      .every((line) => line[1] === ' ' && task.files.includes(line.slice(3))),
    'Unbekannte Änderung im Worktree'
  );
}
export function contextFiles(project, task) {
  const files = {};
  if (task.files.length) check(task.tree || task.kind !== 'implementation', 'Worktree fehlt');
  for (const f of new Set([...task.context, ...task.files])) {
    const base = task.tree?.dir || project.root;
    files[f] = readText(base, f, project.protected, task.files.includes(f));
  }
  return files;
}
export async function applyFiles(project, task, edits, ctx) {
  const { signal, log } = ctx;
  check(
    Array.isArray(edits) && edits.length && edits.length <= task.files.length,
    'Ungültige Änderungsliste'
  );
  await verifyTree(task, ctx);
  const dir = task.tree.dir;
  const paths = new Set();
  for (const { path: f, content: s } of edits) {
    check(task.files.includes(f) && !paths.has(f.toLowerCase()), 'Datei nicht freigegeben: ' + f);
    paths.add(f.toLowerCase());
    validPath(f, project.protected);
    check(
      /\.(md|txt|json|html|js|mjs|css|ts|py|gd|yml|yaml|csv)$/i.test(f) &&
        typeof s === 'string' &&
        !!s.trim() &&
        Buffer.byteLength(s) < 120000 &&
        !s.includes('\0') &&
        s === clean(s) &&
        !s.includes('[REDACTED]'),
      'Dateityp, Inhalt oder mögliche Zugangsdaten gesperrt'
    );
    resolveFile(dir, f, project.protected);
  }
  for (const { path: f, content: s } of edits) {
    signal.throwIfAborted();
    const loc = resolveFile(dir, f, project.protected);
    const exists = fs.existsSync(loc);
    fs.mkdirSync(path.dirname(loc), { recursive: true });
    fs.writeFileSync(loc, s, { encoding: 'utf8', flag: exists ? 'w' : 'wx' });
    log(exists ? 'FILE_MODIFIED' : 'FILE_CREATED', f, { sha256: sha(s) });
  }
  await git(dir, ['add', '--', ...edits.map((e) => e.path)], { signal, log });
  return await snapshot(task, ctx);
}
export async function snapshot(task, ctx) {
  await verifyTree(task, ctx);
  const dir = task.tree.dir;
  const opts = { signal: ctx.signal };
  const diff = await git(dir, ['diff', '--no-textconv', '--no-ext-diff', '--cached', '--binary'], opts);
  check(diff && clean(diff) === diff, 'Kein prüfbarer Diff oder möglicher Geheimnisfund');
  const tree = await git(dir, ['write-tree'], opts);
  return { tree, diff, digest: sha(diff) };
}
// Fast-forward auf einen eigenen lokalen Branch per Compare-and-Swap. Kein Checkout im Benutzerverzeichnis.
export async function integrate(cfg, project, task, ctx) {
  const { log, signal } = ctx;
  check(
    !project.readOnly &&
      !project.archived &&
      task.status === 'reviewed' &&
      task.tests?.ok &&
      task.review?.approved &&
      task.review.agent !== task.worker.id,
    'Fehlende Freigaben'
  );
  protectRoot(directory(project.root), cfg, ctx.sources);
  branchAllowed(project.integration, cfg);
  branchAllowed(task.tree.branch, cfg);
  const { dir, branch, base, original } = task.tree;
  const info = await inspect(project.root, { signal });
  check(
    !info.dirty && info.head === original && info.remote === project.remote,
    'Hauptarbeitsbaum hat sich geändert'
  );
  const { tree, digest } = await snapshot(task, ctx);
  check(tree === task.snapshot.tree && digest === task.snapshot.digest, 'Änderung seit dem Review');
  const opts = { signal, log };
  const ref = 'refs/heads/' + project.integration;
  const branches = await git(dir, ['worktree', 'list', '--porcelain'], opts);
  check(!branches.split(/\r?\n/).includes('branch ' + ref), 'Integrationsbranch ist ausgecheckt');
  const exists = await git(dir, ['branch', '--list', project.integration], opts);
  check(
    exists ? (await git(dir, ['rev-parse', ref], opts)) === base : base === original,
    'Integrationskonflikt. Neuer Review erforderlich.'
  );
  const commit = await git(
    dir,
    [
      '-c',
      'user.name=NEXUS',
      '-c',
      'user.email=nexus@localhost',
      'commit-tree',
      tree,
      '-p',
      base,
      '-m',
      'NEXUS ' + task.id + ' ' + task.title,
    ],
    opts
  );
  log('COMMIT_CREATED', commit, { tree, base });
  signal.throwIfAborted();
  const input = `update refs/heads/${branch} ${commit} ${base}\nupdate ${ref} ${commit} ${exists ? base : '0'.repeat(base.length)}\n`;
  await git(dir, ['update-ref', '--stdin'], { ...opts, input });
  return commit;
}
