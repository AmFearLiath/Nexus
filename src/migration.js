import fs from 'node:fs';
import path from 'node:path';
import { setImmediate as yieldTurn } from 'node:timers/promises';
import { id, check, str, sha, excluded, directory, resolveFile, inside } from './security.js';
import { inspect } from './git.js';
import { readJSON } from './config.js';

const normalize = (s) =>
  s
    .replace(/^git@github\.com:/i, 'https://github.com/')
    .replace(/\.git$/i, '')
    .toLowerCase();
export async function registerProfiles(db, cfg) {
  for (const entry of cfg.profiles) {
    let info,
      reason = 'Lokale Arbeitskopie fehlt';
    for (const dir of entry.roots.filter((p) => fs.existsSync(p))) {
      try {
        const candidate = await inspect(dir, { trusted: true });
        check(normalize(candidate.remote) === normalize(entry.remote), 'Remote stimmt nicht überein');
        info = candidate;
        break;
      } catch (e) {
        reason = e.message;
      }
    }
    const { migration, roots, ...definition } = entry;
    const project = {
      ...definition,
      ...db.get('projects', entry.id),
      ...info,
      unavailable: info ? null : reason,
      readOnly: entry.readOnly,
      trusted: true,
    };
    const m = { status: 'planned', ...db.get('migrations', migration.id), ...migration, project: project.id };
    db.log(
      'PROJECT_ANALYZED',
      info ? project.name + ' · Git geprüft' : reason,
      { project: entry.id },
      { info, reason: info ? null : reason },
      [
        ['projects', project],
        ['migrations', m],
      ]
    );
    if (info && !m.inventory) {
      try {
        await inventory(db, m.id);
      } catch (e) {
        db.log('WARNING', 'Inventur nicht verfügbar', { project: entry.id }, { error: e.message });
      }
    }
  }
}
export function addMigration(db, input) {
  const project = db.need('projects', input.project);
  const source = directory(input.source);
  check(
    !inside(project.root, source) &&
      !inside(source, project.root) &&
      !inside(source, db.dir) &&
      !inside(db.dir, source),
    'Quelle überschneidet sich mit Ziel oder Daten'
  );
  const m = {
    id: id('migration'),
    project: project.id,
    name: str(input.name, 150),
    source,
    strategy: str(input.strategy, 2000),
    exclusions: (input.exclusions || []).map((x) => str(x, 80)),
    status: 'planned',
    adapter: 'metadata',
    packages: [],
  };
  db.log('MIGRATION_REGISTERED', m.name, { project: project.id }, { migration: m }, [['migrations', m]]);
  return m;
}
function csv(line) {
  const values = [];
  let value = '',
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') {
      value += c;
      i++;
    } else if (c === '"') quoted = !quoted;
    else if (!quoted && c === ';') {
      values.push(value);
      value = '';
    } else value += c;
  }
  values.push(value);
  check(!quoted && values.length === 14, 'Auditmatrix hat unerwartetes Format');
  return values;
}
function totals(rows, key) {
  const counts = Object.create(null);
  for (const r of rows) counts[r[key]] = (counts[r[key]] || 0) + 1;
  return counts;
}
// Nur explizit belegte Quellen werden inhaltlich gelesen. Die übrigen Einträge liefern ausschließlich Metadaten.
async function sourceIndex(m, signal) {
  const root = directory(m.source);
  const paths = new Map();
  const skip = new Set(m.skip.map((x) => x.toLowerCase()));
  async function visit(sub) {
    signal?.throwIfAborted();
    for (const ent of await fs.promises.readdir(path.join(root, sub), { withFileTypes: true })) {
      const rel = sub ? sub + '/' + ent.name : ent.name;
      if (
        excluded(rel) ||
        skip.has(rel.toLowerCase()) ||
        skip.has(ent.name.toLowerCase()) ||
        ent.isSymbolicLink()
      )
        continue;
      if (ent.isDirectory()) await visit(rel);
      if (ent.isFile()) paths.set(rel, (await fs.promises.stat(path.join(root, rel))).size);
      check(paths.size < 80000, 'Quellinventar zu groß');
    }
  }
  await visit('');
  return { root, paths };
}
async function digestFile(root, f) {
  const ref = resolveFile(root, f);
  check(fs.statSync(ref).size < 134217728, 'Größenlimit');
  return sha(await fs.promises.readFile(ref));
}
async function audit(m, p, signal) {
  const loc = (f) => resolveFile(p.root, m.audit + '/' + f);
  const sourceTree = await sourceIndex(m, signal);
  const discovered = sourceTree.paths.size;
  const verified = { source: 0, target: 0, changed: 0, additional: 0 };
  const matrix = fs.readFileSync(loc('migration.csv'), 'utf8');
  const records = readJSON(loc('index.json'));
  const parts = readJSON(loc(m.parts));
  const media = readJSON(loc(m.media));
  const grouped = new Map();
  for (const [src, sourceHash, target, targetHash] of media) {
    if (!grouped.has(src)) grouped.set(src, []);
    grouped.get(src).push({ sourceHash, target: m.mediaRoot + '/' + target, targetHash });
  }
  const contracts = p.contracts.map((file) => {
    const loc = path.join(p.root, file);
    check(!excluded(file) && inside(p.root, fs.realpathSync.native(loc)), 'Dokumentpfad unzulässig');
    return { file, sha256: sha(fs.readFileSync(loc)) };
  });
  const modules = fs
    .readdirSync(resolveFile(p.root, m.modules), { withFileTypes: true })
    .filter((x) => x.isDirectory() && !excluded(x.name))
    .map((x) => x.name);
  const rows = [];
  for (const line of matrix.trimEnd().split(/\r?\n/).slice(1)) {
    if (!line) continue;
    const [source, type, size, origin, tag, , area, , , , , , , hash] = csv(line);
    if (m.skipOrigins.includes(origin)) continue;
    const record = records[source];
    const row = {
      source,
      type,
      size: Number(size),
      origin,
      tag,
      area,
      hash,
      dependencies: record?.imports || [],
      status: 'blocked',
      decision: 'Herkunft und Funktion einzeln klären',
      license: 'offen',
      integration: 'offen',
      test: 'offen',
      agent: null,
      reviewer: null,
    };
    const actual = sourceTree.paths.get(source);
    sourceTree.paths.delete(source);
    if (excluded(source) || ['E', 'A'].includes(tag) || ['ausgeschlossen', 'privat'].includes(origin)) {
      row.status = 'excluded';
      row.decision = 'Sperre aus Audit oder Profil';
    } else if (!record || origin === 'fehlend' || actual == null) {
      row.status = 'missing';
      row.decision = 'Historischer Pfad fehlt';
    } else if (actual !== row.size) {
      row.decision = 'Quellgröße weicht vom Audit ab';
      verified.changed++;
    } else if (hash && hash === record.sha256) {
      const part = parts[source];
      if ((part || grouped.has(source)) && m.sourceScope.some((start) => source.startsWith(start))) {
        try {
          row.sourceVerified = hash === (await digestFile(sourceTree.root, source));
        } catch {
          row.sourceVerified = false;
        }
        if (row.sourceVerified) verified.source++;
      }
      if ((part || grouped.has(source)) && !row.sourceVerified) {
        row.decision = 'Quellhash nicht bestätigt';
        verified.changed++;
      } else if (part && part.sha256 === hash && fs.existsSync(resolveFile(p.root, part.target))) {
        row.status = 'partial';
        row.target = part.target;
        row.parts = part.parts;
        row.targetHash = await digestFile(p.root, part.target);
        row.decision = 'Teilregister mit passendem Inventarhash. Gesamte Datei gesperrt.';
      } else if (grouped.has(source)) {
        const targets = grouped.get(source);
        for (const target of targets) {
          try {
            target.match =
              target.sourceHash === hash && (await digestFile(p.root, target.target)) === target.targetHash;
            if (target.match) verified.target++;
          } catch {
            target.match = false;
          }
        }
        row.targets = targets;
        if (targets.every((x) => x.match)) {
          row.status = 'present';
          row.target = targets.map((t) => t.target).join(', ');
          row.decision =
            'Mediennachweis und Zielhash stimmen überein. Rechte und Spieleinsatz separat prüfen.';
        } else row.decision = 'Abweichender Mediennachweis oder Zielhash';
      } else if (origin === 'gemischt' || tag === 'P') {
        row.status = 'mixed';
        row.decision = 'Nur belegte Bestandteile isolieren';
      }
    } else row.decision = 'Hash und Index weichen voneinander ab';
    rows.push(row);
    if (rows.length % 40 === 0) {
      await yieldTurn();
      signal?.throwIfAborted();
    }
  }
  for (const [source, size] of sourceTree.paths) {
    if (source.startsWith('.') || /(?:\.db|\.log|\.sqlite)$/i.test(source)) continue;
    rows.push({
      source,
      size,
      type: path.extname(source),
      origin: 'nicht im Audit',
      status: 'blocked',
      decision: 'Neuer Dateiname. Herkunft prüfen.',
    });
    verified.additional++;
  }
  return {
    rows,
    contracts,
    modules,
    verified,
    discovered,
    matrixHash: sha(matrix),
    head: readJSON(loc('summary.json')).head,
    media: media.length,
  };
}
async function metadata(m, p, signal) {
  const rows = [];
  async function visit(root, sub = '') {
    signal?.throwIfAborted();
    for (const ent of await fs.promises.readdir(path.join(root, sub), { withFileTypes: true })) {
      const source = sub ? sub + '/' + ent.name : ent.name;
      if (
        excluded(source) ||
        ent.name.startsWith('.') ||
        ['node_modules', 'vendor', 'backups', '__pycache__'].includes(ent.name) ||
        ent.isSymbolicLink() ||
        m.exclusions.some((x) => source.toLowerCase().includes(x.toLowerCase().replaceAll('*', '')))
      )
        continue;
      if (ent.isDirectory()) await visit(root, source);
      else if (ent.isFile())
        rows.push({
          source,
          type: path.extname(source),
          origin: 'ungeklärt',
          status: 'blocked',
          decision: 'Einzelprüfung erforderlich',
        });
      check(rows.length <= 50000, 'Inventar zu groß');
    }
  }
  await visit(directory(m.source));
  return { rows };
}
export async function inventory(db, key, signal) {
  const m = db.need('migrations', key),
    p = db.need('projects', m.project);
  const importer = { 'audit-v1': audit, metadata }[m.adapter];
  check(importer && !p.unavailable, 'Inventur nicht möglich');
  const { rows, ...stats } = await importer(m, p, signal);
  signal?.throwIfAborted();
  const summary = {
    ...stats,
    total: rows.length,
    counts: totals(rows, 'status'),
    origins: totals(rows, 'origin'),
    created: new Date().toISOString(),
    hash: sha(JSON.stringify(rows)),
  };
  db.log(
    'MIGRATION_INVENTORY_CREATED',
    rows.length + ' Positionen erfasst',
    { project: p.id },
    { migration: key, summary },
    [['migrations', { ...m, inventory: summary }]],
    { id: key, rows }
  );
  return summary;
}

export function evidence(db, key) {
  const m = db.need('migrations', key);
  const i = m.inventory;
  check(i, 'Vor der Analyse eine Inventur durchführen');
  const entries = (q) =>
    db
      .inventory(key, { q }, 30)
      .rows.filter((r) => r.status !== 'excluded')
      .map((r) => r.source);
  return {
    stand: i.created,
    verfahren: m.strategy,
    positionen: i.total,
    befunde: i.counts,
    hashpruefung: i.verified,
    medienzeilen: i.media,
    zusatzpfade: entries('nicht im Audit'),
    groessenabweichungen: entries('Quellgröße weicht'),
    hinweis:
      'Maximal 30 Pfade je Ausnahmeliste. Keine pauschale Lizenz- oder Funktionsfreigabe. Prüfstand ' +
      i.hash,
  };
}
