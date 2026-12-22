import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';

export function check(value, msg = 'Ungültige Eingabe') {
  if (!value) throw new Error(msg);
}
export const id = (prefix) => prefix + '-' + randomUUID().slice(0, 12);
export const sha = (data) => createHash('sha256').update(data).digest('hex');
export function clean(s) {
  return s
    .replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/gi, '[REDACTED]')
    .replace(
      /\b(?:sk-[\w-]{12,}|gh[pousr]_[\w-]{12,}|github_pat_[\w-]+|AKIA[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b/g,
      '[REDACTED]'
    )
    .replace(/(https?:\/\/)[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/\b(Bearer|Basic)\s+[a-z0-9._~+\/=-]+/gi, '$1 [REDACTED]')
    .replace(
      /((?:api[_-]?key|password|passwd|passwort|secret|access[_-]?token|auth[_-]?token|token|authorization|cookie)\\?["']?\s*[:=]\s*\\?["']?)(?:Bearer\s+)?[^\s"',;}\\]*/gi,
      '$1[REDACTED]'
    );
}
export function redact(x) {
  if (typeof x === 'string') return clean(x);
  if (Array.isArray(x)) return x.map(redact);
  if (!x || typeof x !== 'object') return x;
  return Object.fromEntries(
    Object.entries(x).map(([k, v]) => [
      k,
      /^(?:password|passwd|secret|(?:access[_-]?|auth[_-]?|refresh[_-]?)?token|authorization|api[_-]?key|cookie|passwort)$/i.test(
        k
      )
        ? '[REDACTED]'
        : redact(v),
    ])
  );
}
export function bounded(n, min, max) {
  n = Number(n);
  check(Number.isInteger(n) && n >= min && n <= max, `Wert muss zwischen ${min} und ${max} liegen`);
  return n;
}
export function str(s, max = 3000) {
  check(
    typeof s === 'string' && s.trim() && s.length <= max,
    `Text fehlt oder ist länger als ${max} Zeichen`
  );
  return clean(s.trim());
}
export const excluded = (s) => /ashfall|(^|[\\/])(?:_?reference|donotuse)([\\/]|$)/i.test(s);
export const inside = (a, b) => {
  const rel = path.relative(path.resolve(a), path.resolve(b));
  return !rel || (!rel.startsWith('..') && !path.isAbsolute(rel));
};
export function directory(s) {
  check(
    path.isAbsolute(s) && !excluded(s) && !s.startsWith('\\\\') && !s.startsWith('//'),
    'Lokaler Pfad erforderlich oder Quelle ausgeschlossen'
  );
  const resolved = fs.realpathSync.native(s);
  check(!excluded(resolved) && fs.statSync(resolved).isDirectory(), 'Ordner gesperrt');
  return resolved;
}
export function validPath(file, protectedFiles = []) {
  check(
    typeof file === 'string' &&
      file.length < 241 &&
      !excluded(file) &&
      file
        .split('/')
        .every(
          (s) =>
            /^[\p{L}\d_][\p{L}\d_ .()\[\]-]*$/u.test(s) &&
            !/[. ]$/.test(s) &&
            !/^(?:con|nul|aux|prn|lpt\d|com\d)(?:\.|$)/i.test(s)
        ) &&
      !/(?:^|\/)(?:node_modules|vendor|secrets?|credentials?|private|backups?|id_rsa|auth\.json|package(?:-lock)?\.json|AGENTS\.md)(?:[./]|$)|\.(?:key|pem|pfx|db|env|sqlite|exe|bat|cmd|ps1|sh)$/i.test(
        file
      ) &&
      !protectedFiles.some((p) => inside('/' + p, '/' + file)),
    'Geschützter oder unzulässiger Pfad: ' + file
  );
  return file;
}
// Der Pfad wird vor jedem Zugriff erneut geprüft. Es werden nur einzelne reguläre Dateien akzeptiert.
export function resolveFile(base, file, protect = []) {
  validPath(file, protect);
  let loc = base;
  for (const part of file.split('/')) {
    loc = path.join(loc, part);
    const st = fs.lstatSync(loc, { throwIfNoEntry: false });
    if (st)
      check(
        !st.isSymbolicLink() &&
          (st.isDirectory() || (st.isFile() && st.nlink === 1)) &&
          inside(base, fs.realpathSync.native(loc)),
        'Verknüpfungen sind gesperrt'
      );
  }
  return loc;
}
export function readText(base, file, protect = [], optional = false) {
  const loc = resolveFile(base, file, protect);
  if (optional && !fs.existsSync(loc)) return null;
  check(fs.statSync(loc).size <= 120000, 'Datei zu groß: ' + file);
  const s = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(loc));
  check(!s.includes('\0') && clean(s) === s, 'Binärdaten oder mögliche Zugangsdaten: ' + file);
  return s;
}
