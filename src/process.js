import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { check } from './security.js';

const win = process.platform === 'win32';
export function executable(name) {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(path.isAbsolute);
  if (win && name === 'codex') {
    const root = path.join(process.env.USERPROFILE || '', '\\.vscode\\extensions');
    if (fs.existsSync(root))
      dirs.push(
        ...fs
          .readdirSync(root)
          .filter((x) => /^openai\.chatgpt-.*win32-x64$/.test(x))
          .sort()
          .reverse()
          .map((x) => path.join(root, x, 'bin/windows-x86_64'))
      );
  }
  for (const d of dirs) {
    const p = path.join(d, name + (win ? '.exe' : ''));
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
}
function environment() {
  const keep =
    /^(systemroot|windir|comspec|path|pathext|appdata|localappdata|programfiles|programdata|temp|tmp|home|userprofile|homedrive|homepath|username|lang|lc_all|systemdrive)$/i;
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([k]) => keep.test(k))),
    GIT_TERMINAL_PROMPT: '0',
    GIT_OPTIONAL_LOCKS: '0',
    NO_COLOR: '1',
  };
}
export function deadline(parent, ms) {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(new Error('Zeitlimit überschritten')), ms);
  timer.unref();
  const relay = () => c.abort(parent.reason);
  if (parent?.aborted) relay();
  else parent?.addEventListener('abort', relay, { once: true });
  return {
    signal: c.signal,
    close() {
      clearTimeout(timer);
      parent?.removeEventListener('abort', relay);
    },
  };
}
export function run(bin, args = [], options = {}) {
  const { cwd, signal, input = '', timeout = 15000, log = () => {}, allow = [], limit = 8388608 } = options;
  check(path.isAbsolute(bin), 'Absoluter Programmpfad erforderlich');
  signal?.throwIfAborted();
  const child = spawn(bin, args, {
    cwd,
    windowsHide: true,
    shell: false,
    detached: !win,
    env: environment(),
    stdio: 'pipe',
  });
  const life = deadline(signal, timeout);
  return new Promise((resolve, reject) => {
    let reason,
      bytes = 0,
      out = '',
      err = '',
      last = 0;
    const order = [];
    const kill = (error) => {
      if (reason) return;
      reason = error;
      if (!child.pid || child.exitCode !== null) return;
      try {
        if (win)
          spawnSync(
            path.join(process.env.SystemRoot, 'System32/taskkill.exe'),
            ['/pid', String(child.pid), '/T', '/F'],
            { windowsHide: true, timeout: 3000 }
          );
        else process.kill(-child.pid, 'SIGKILL');
      } catch {}
      if (child.exitCode === null) child.kill('SIGKILL');
    };
    life.signal.addEventListener('abort', () => kill(life.signal.reason), { once: true });
    child.once('error', (e) => {
      reason = e;
    });
    child.stdin.on('error', () => {});
    for (const [name, pipe] of [
      ['stdout', child.stdout],
      ['stderr', child.stderr],
    ]) {
      pipe.setEncoding('utf8');
      pipe.on('data', (s) => {
        bytes += Buffer.byteLength(s);
        if (name === 'stdout') out += s;
        else err += s;
        order.push({ name, chars: s.length, clock: process.hrtime.bigint().toString() });
        if (Date.now() - last >= 1200) {
          last = Date.now();
          try {
            log('COMMAND_PROGRESS', 'Prozess gibt Daten aus', { pid: child.pid, bytes, channel: name });
          } catch (e) {
            kill(e);
          }
        }
        if (bytes > limit) kill(new Error('Prozessausgabe überschreitet das Limit'));
      });
    }
    child.once('close', (code, term) => {
      life.close();
      try {
        if (out || err)
          log('COMMAND_OUTPUT', path.basename(bin) + ' · Ausgabe', { stdout: out, stderr: err, order });
        const ok = !reason && (code === 0 || allow.includes(code));
        log(ok ? 'COMMAND_COMPLETED' : 'COMMAND_FAILED', path.basename(bin) + ' · Exit ' + code, {
          pid: child.pid,
          code,
          signal: term,
          error: reason?.message,
        });
        if (!ok) reject(reason || new Error(err.trim() || 'Prozessfehler ' + code));
        else resolve({ out, err, code });
      } catch (e) {
        reject(e);
      }
    });
    try {
      log('COMMAND_STARTED', path.basename(bin) + ' gestartet', { pid: child.pid, bin, args, cwd });
    } catch (e) {
      kill(e);
    }
    child.stdin.end(input);
  });
}
