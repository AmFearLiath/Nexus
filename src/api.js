import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { root } from './config.js';
import { check, clean, redact, bounded } from './security.js';

const secret = () => randomBytes(32).toString('hex');
const match = (a, b) =>
  typeof a === 'string' && /^[a-f0-9]{64}$/.test(a) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const files = new Map([
  ['/', 'index.html'],
  ['/style.css', 'style.css'],
  ['/app.js', 'app.js'],
  ['/view.js', 'view.js'],
  ['/theme.js', 'theme.js'],
  ['/icons.js', 'icons.js'],
  ['/effects.js', 'effects.js'],
  ['/effects.css', 'effects.css'],
  ['/logo.svg', 'logo.svg'],
  ['/forms.js', 'forms.js'],
  ['/pages.js', 'pages.js'],
]);
const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml' };
function send(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value ?? {}));
}
async function body(req) {
  check(req.headers['content-type']?.split(';')[0] === 'application/json', 'JSON erforderlich');
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    check(size < 262144, 'Anfrage zu groß');
    chunks.push(part);
  }
  const x = JSON.parse(Buffer.concat(chunks).toString());
  check(x && typeof x === 'object' && !Array.isArray(x), 'Objekt erwartet');
  return x;
}
function stream(db, req, res, after) {
  let cursor = Number(req.headers['last-event-id'] || after || 0);
  check(Number.isSafeInteger(cursor) && cursor >= 0 && cursor <= db.seq, 'Ungültige Sequenz');
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  res.write('retry: 1800\n\n');
  let scheduled = false;
  const deliver = () => {
    if (scheduled || res.destroyed) return;
    scheduled = true;
    const batch = db.events({ after: cursor, asc: true }, 60);
    for (const entry of batch) {
      if (entry.seq !== cursor + 1) {
        res.end('event: gap\ndata: {}\n\n');
        return;
      }
      cursor = entry.seq;
      if (!res.write(`id: ${cursor}\ndata: ${JSON.stringify(entry)}\n\n`)) {
        res.once('drain', () => {
          scheduled = false;
          deliver();
        });
        return;
      }
    }
    scheduled = false;
    if (cursor < db.seq) setImmediate(deliver);
  };
  const ping = setInterval(() => res.write(': keep-alive\n\n'), 15000);
  res.once('close', () => {
    clearInterval(ping);
    db.off('event', deliver);
  });
  db.on('event', deliver);
  deliver();
}
async function download(db, res, filter) {
  const inventory = filter.migration;
  res.writeHead(200, {
    'Content-Disposition': 'attachment; filename="nexus-' + (inventory ? 'inventory' : 'events') + '.jsonl"',
    'Content-Type': 'application/x-ndjson',
  });
  let after = 0,
    offset = 0;
  const end = db.seq;
  while (!res.destroyed) {
    const rows = inventory
      ? db.inventory(inventory, { offset }, 100).rows
      : db.events({ after, before: end + 1, asc: true }, 40, true);
    if (!rows.length) break;
    for (const r of rows) {
      if (!res.write(JSON.stringify(r) + '\n')) await once(res, 'drain');
      after = r.seq;
      offset++;
    }
  }
  res.end();
}

export async function serve(core) {
  const cfg = core.cfg,
    db = core.db;
  const key = secret(),
    session = secret();
  let origin, stopping;
  const cookie = 'nx' + secret().slice(0, 12);
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"
    );
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    let op;
    try {
      if (
        !origin ||
        'http://' + req.headers.host !== origin ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] && !['none', 'same-origin'].includes(req.headers['sec-fetch-site']))
      )
        return send(res, 403, { error: 'Unzulässiger Ursprung' });
      const url = new URL(req.url, origin),
        route = url.pathname;
      if (req.method === 'GET' && files.has(route)) {
        const file = path.join(root, 'public', files.get(route));
        const data = fs.readFileSync(file);
        res.writeHead(200, { 'Content-Type': mime[file.split('.').pop()] + '; charset=utf-8' });
        return res.end(data);
      }
      const admin = match(req.headers['x-nexus-key'], key);
      if (req.method === 'POST' && route === '/api/login') {
        const data = await body(req);
        if (!match(data.key, key)) return send(res, 403, { error: 'Startlink ungültig' });
        res.setHeader('Set-Cookie', cookie + '=' + session + '; HttpOnly; SameSite=Strict; Path=/');
        return send(res, 200, { ok: true });
      }
      const auth = req.headers.cookie
        ?.split(/;\s*/)
        .find((x) => x.startsWith(cookie + '='))
        ?.split('=')[1];
      if (!admin && !match(auth, session))
        return send(res, 401, { error: 'Bitte NEXUS über start.cmd öffnen.' });
      if (stopping) return send(res, 503, { error: 'Server wird beendet' });
      const filter = Object.fromEntries(url.searchParams);
      if (req.method === 'GET') {
        switch (route) {
          case '/api/state':
            return send(res, 200, redact(core.state()));
          case '/api/stream':
            return stream(db, req, res, filter.after);
          case '/api/events':
            return send(res, 200, db.events(filter, bounded(filter.limit || 80, 1, 200)));
          case '/api/event':
            return send(res, 200, db.event(bounded(filter.seq, 1, db.seq)));
          case '/api/inventory':
            return send(res, 200, db.inventory(strId(filter.id), filter));
          case '/api/export':
            return await download(db, res, filter);
        }
      }
      if (req.method === 'POST' && route.startsWith('/api/')) {
        if (!admin && (req.headers.origin !== origin || req.headers['x-nexus'] !== '1'))
          return send(res, 403, { error: 'Anfrage gesperrt' });
        op = route.slice(5);
        if (op === 'mcp' && !admin) return send(res, 403, { error: 'Nur über die lokale Brücke' });
        const data = await body(req);
        if (op === 'stop' && admin) {
          send(res, 200, { stopped: true });
          setImmediate(close);
          return;
        }
        const result = await core.action(op, data);
        return send(res, 200, redact(result));
      }
      return send(res, 404, { error: 'Unbekannter Endpunkt' });
    } catch (error) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      const message = clean(error.message);
      if (op && !db.failed && !stopping) {
        try {
          db.log('PERMISSION_DENIED', 'Aktion abgewiesen', {}, { op, error: message });
        } catch {}
      }
      send(res, 400, { error: message });
    }
  });
  server.listen(cfg.port, cfg.host);
  await once(server, 'listening');
  cfg.port = server.address().port;
  origin = 'http://' + (cfg.host === '::1' ? '[::1]' : cfg.host) + ':' + cfg.port;
  const run = { origin, key, pid: process.pid };
  fs.writeFileSync(cfg.run, JSON.stringify(run), { mode: 0o600 });
  function close() {
    if (!stopping)
      stopping = (async () => {
        server.close();
        server.closeAllConnections();
        await core.shutdown();
        if (fs.existsSync(cfg.run) && JSON.parse(fs.readFileSync(cfg.run, 'utf8')).key === key)
          fs.unlinkSync(cfg.run);
      })();
    return stopping;
  }
  return { run, close };
}
function strId(s) {
  check(typeof s === 'string' && s.length <= 90);
  return s;
}
