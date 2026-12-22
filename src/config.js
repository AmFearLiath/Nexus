import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './security.js';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const readJSON = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
export function configuration(overrides = {}) {
  const file = path.join(root, 'config/local.json');
  const c = {
    ...readJSON(path.join(root, 'config/defaults.json')),
    ...(fs.existsSync(file) ? readJSON(file) : {}),
    ...overrides,
  };
  check(['127.0.0.1', '::1'].includes(c.host), 'Nur Loopback zulässig');
  check(Number.isInteger(c.port) && c.port >= 0 && c.port < 65536, 'Ungültiger Port');
  check(/^http:\/\/(127\.0\.0\.1|\[::1\]):\d{1,5}$/.test(c.ollama), 'Ollama nur lokal');
  c.data = path.resolve(root, c.data);
  c.workspace = path.resolve(root, c.workspace);
  c.run = path.join(c.data, 'run.json');
  c.work = path.join(c.data, 'work');
  c.profiles = c.projects.map((f) => readJSON(path.join(root, 'config', f)));
  return c;
}
export const defaults = {
  lead: 'astra',
  fallback: 'local-lead',
  parallel: 2,
  timeout: 180,
  corrections: 2,
  autonomy: 2,
  sessionMinutes: 30,
  minRAM: 1,
  keepAlive: 0,
  context: 4096,
  temperature: 0.1,
  maxTokens: 1500,
  maxRetries: 1,
  notify: false,
  intensity: {
    analysis: 'low',
    planning: 'high',
    implementation: 'medium',
    documentation: 'medium',
    review: 'high',
    security: 'high',
  },
};
