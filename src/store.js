import { DatabaseSync } from 'node:sqlite';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { sha, check, redact } from './security.js';

const json = JSON.stringify;
const decode = (row) => row && JSON.parse(row.data);
const indexFields = ['type', 'project', 'session', 'task', 'agent', 'severity'];
export function summary(e) {
  const { payload, ...meta } = e;
  return { ...meta, bytes: Buffer.byteLength(json(payload)) };
}
function chatEntry(e) {
  const p = e.payload || {};
  let text =
    p.text || p.review?.findings || p.findings || p.reason || p.error || p.raw || p.prompt || p.task?.goal;
  if (p.raw || p.prompt) {
    try {
      const obj = JSON.parse(p.raw || p.prompt.split('\n').at(-1));
      text = obj.result || obj.goal || obj.findings || obj.tasks?.map((t) => t.title).join('\n') || text;
    } catch {}
  }
  const preview = String(text || e.title);
  return { ...summary(e), preview: preview.slice(0, 600), more: preview.length > 600 };
}

// Der zweite SQLite-Handle hält eine prozessgebundene Sperre. SQLite löst sie auch bei Absturz.
export class Store extends EventEmitter {
  constructor(dir) {
    super();
    fs.mkdirSync(dir, { recursive: true });
    this.dir = dir;
    this.lock = new DatabaseSync(path.join(dir, 'owner.sqlite'));
    try {
      this.lock.exec('BEGIN EXCLUSIVE');
    } catch {
      this.lock.close();
      throw new Error('Das Datenverzeichnis ist bereits in Benutzung.');
    }
    this.db = new DatabaseSync(path.join(dir, 'nexus.sqlite'));
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=1000;
      CREATE TABLE IF NOT EXISTS objects(kind TEXT,id TEXT,data TEXT NOT NULL, PRIMARY KEY(kind,id));
      CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,uuid TEXT UNIQUE,type TEXT,project TEXT,session TEXT,task TEXT,agent TEXT,severity TEXT,data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS scope ON events(task,seq);
      CREATE INDEX IF NOT EXISTS sessionevents ON events(session,seq);
      CREATE TABLE IF NOT EXISTS inventory(migration TEXT,source TEXT,status TEXT,data TEXT NOT NULL, PRIMARY KEY(migration,source));
      CREATE TRIGGER IF NOT EXISTS immutable BEFORE UPDATE ON events BEGIN SELECT RAISE(ABORT,'append only'); END;
      CREATE TRIGGER IF NOT EXISTS permanent BEFORE DELETE ON events BEGIN SELECT RAISE(ABORT,'append only'); END;`);
    this.tail = decode(this.db.prepare('SELECT data FROM events ORDER BY seq DESC LIMIT 1').get());
    this.seq = this.tail?.seq || 0;
    this.setMaxListeners(0);
    this.verify();
  }
  verify() {
    let prev = '0',
      n = 0;
    const page = this.db.prepare('SELECT seq,data FROM events WHERE seq>? ORDER BY seq LIMIT 100');
    while (n < this.seq)
      for (const row of page.all(n)) {
        const { hash, ...e } = decode(row);
        check(
          ++n === row.seq && e.seq === n && prev === e.previous && hash === sha(json(e)),
          'Ereigniskette beschädigt bei ' + n
        );
        prev = hash;
      }
    const head = this.get('system', 'head');
    check(!n ? !head : head?.hash === prev && head?.seq === n, 'Ereignisende fehlt');
    return n;
  }
  get(kind, id) {
    return decode(this.db.prepare('SELECT data FROM objects WHERE kind=? AND id=?').get(kind, id));
  }
  need(kind, id) {
    const o = this.get(kind, id);
    check(o, 'Eintrag fehlt: ' + kind + '/' + id);
    return o;
  }
  list(kind) {
    return this.db.prepare('SELECT data FROM objects WHERE kind=? ORDER BY rowid').all(kind).map(decode);
  }
  event(seq) {
    return decode(this.db.prepare('SELECT data FROM events WHERE seq=?').get(seq));
  }
  metrics() {
    return this.db
      .prepare(
        `SELECT agent,
      coalesce(json_extract(data,'$.model'),'CLI-Standard') AS model,
      count(*) AS replies, round(avg(json_extract(data,'$.payload.duration'))) AS average
      FROM events WHERE type='AGENT_RESPONSE'
      GROUP BY agent,model ORDER BY replies DESC`
      )
      .all();
  }
  events(filter = {}, limit = 100, full = false) {
    const where = ['seq > ?', 'seq < ?'],
      args = [Number(filter.after) || 0, Number(filter.before) || Number.MAX_SAFE_INTEGER];
    for (const k of indexFields)
      if (filter[k]) {
        where.push(k + '=?');
        args.push(filter[k]);
      }
    if (filter.q) {
      where.push('instr(lower(data),lower(?))>0');
      args.push(filter.q);
    }
    if (filter.group === 'chat')
      where.push(
        "type IN ('USER_MESSAGE','AGENT_MESSAGE','AGENT_RESPONSE','QUESTION','REVIEW_RESULT','CORRECTION_REQUESTED','DECISION','APPROVAL','REJECTION')"
      );
    if (filter.group === 'terminal')
      where.push("(type LIKE 'COMMAND_%' OR type LIKE 'TEST_%' OR type LIKE 'TOOL_%')");
    const rows = this.db
      .prepare(
        `SELECT data FROM events WHERE ${where.join(' AND ')} ORDER BY seq ${filter.asc ? 'ASC' : 'DESC'} LIMIT ?`
      )
      .all(...args, limit)
      .map(decode);
    return full ? rows : rows.map(filter.group === 'chat' ? chatEntry : summary);
  }
  // Ein Zustandswechsel und sein Nachweis werden unteilbar festgeschrieben.
  log(type, title, meta = {}, payload = {}, writes = [], inventory = null, removals = []) {
    check(!this.failed, 'Datenspeicher gesperrt');
    const before = { title, payload, writes, meta },
      safe = redact(before);
    const e = {
      version: 1,
      seq: this.seq + 1,
      id: randomUUID(),
      time: new Date().toISOString(),
      clock: process.hrtime.bigint().toString(),
      type,
      severity: /ERROR|FAILED|DENIED|BLOCKED|EMERGENCY/.test(type)
        ? 'error'
        : /WARNING|STOP|QUOTA/.test(type)
          ? 'warn'
          : 'info',
      ...safe.meta,
      correlation: meta.correlation || meta.task || meta.session || meta.project || null,
      title: safe.title,
      mime: meta.mime || 'application/json',
      payload: safe.payload,
      redacted: json(before) !== json(safe),
      previous: this.tail?.hash || '0',
    };
    if (writes.length)
      e.changes = safe.writes.map(([kind, obj]) => ({ kind, id: obj.id, sha256: sha(json(obj)) }));
    if (removals.length) e.removed = removals;
    e.hash = sha(json(e));
    try {
      this.db.exec('BEGIN IMMEDIATE');
      const put = this.db.prepare('INSERT OR REPLACE INTO objects VALUES(?,?,?)');
      for (const [kind, obj] of safe.writes) put.run(kind, obj.id, json(obj));
      for (const [kind, id] of removals)
        this.db.prepare('DELETE FROM objects WHERE kind=? AND id=?').run(kind, id);
      if (inventory) {
        this.db.prepare('DELETE FROM inventory WHERE migration=?').run(inventory.id);
        const insert = this.db.prepare('INSERT INTO inventory VALUES(?,?,?,?)');
        for (const row of inventory.rows) insert.run(inventory.id, row.source, row.status, json(redact(row)));
      }
      this.db
        .prepare('INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?)')
        .run(e.seq, e.id, ...indexFields.map((k) => e[k] ?? null), json(e));
      put.run('system', 'head', json({ hash: e.hash, seq: e.seq }));
      this.db.exec('COMMIT');
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {}
      this.failed = err.message;
      this.emit('fault', err);
      throw err;
    }
    this.tail = e;
    this.seq = e.seq;
    this.emit('event', summary(e));
    return e;
  }
  inventory(id, { q = '', status = '', offset = 0 } = {}, limit = 80) {
    const expr = "migration=? AND (?='' OR status=?) AND instr(lower(data),lower(?))>0";
    const args = [id, status, status, q];
    return {
      count: this.db.prepare('SELECT count(*) n FROM inventory WHERE ' + expr).get(...args).n,
      rows: this.db
        .prepare('SELECT data FROM inventory WHERE ' + expr + ' ORDER BY source LIMIT ? OFFSET ?')
        .all(...args, limit, Number(offset) || 0)
        .map(decode),
    };
  }
  backup() {
    const file = path.join(this.dir, 'backup-' + Date.now() + '.sqlite');
    this.db.prepare('VACUUM INTO ?').run(file);
    this.log('BACKUP_CREATED', 'Lokale Sicherung erstellt', {}, { file });
    return file;
  }
  close() {
    this.db.close();
    this.lock.close();
  }
}
