import { configuration, readJSON } from './config.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { check } from './security.js';

export function link({ origin, key }) {
  check(
    /^http:\/\/(127\.0\.0\.1|\[::1\]):\d{1,5}$/.test(origin) && /^[a-f0-9]{64}$/.test(key),
    'Ungültige Laufzeitdaten'
  );
  return origin + '/#access=' + key;
}
export function openBrowser(state) {
  const target = link(state);
  const win = process.platform === 'win32';
  const child = spawn(
    win ? 'rundll32.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open',
    win ? ['url.dll,FileProtocolHandler', target] : [target],
    { windowsHide: true, detached: true, shell: false, stdio: 'ignore' }
  );
  child.on('error', () => console.log('Browser bitte manuell öffnen', target));
  child.unref();
}
export async function control(cfg, op) {
  if (!fs.existsSync(cfg.run)) return false;
  const state = readJSON(cfg.run);
  link(state);
  const r = await fetch(state.origin + '/api/' + (op === 'stop' ? 'stop' : 'state'), {
    method: op === 'stop' ? 'POST' : 'GET',
    headers: { 'X-Nexus-Key': state.key, 'Content-Type': 'application/json' },
    body: op === 'stop' ? '{}' : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(3500),
  });
  check(r.ok, 'Laufzeitstatus nicht bestätigt');
  if (op === 'open') openBrowser(state);
  if (op === 'link') console.log(link(state));
  return true;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const op = process.argv[2] || 'open';
  const ok = await control(configuration(), op);
  if (!ok) console.log('NEXUS läuft nicht.');
  else if (op === 'stop') console.log('Kontrollierter Stopp angefordert.');
}
