import { isDeepStrictEqual } from 'node:util';
import { readText, resolveFile, check, sha, validPath } from './security.js';
import { run } from './process.js';
import { git, snapshot } from './git.js';

// Aus generierten Dateien wird kein Programm gestartet. Syntax- und Datenprüfungen laufen getrennt.
export async function testChanges(task, project, ctx) {
  const { log, signal } = ctx,
    dir = task.tree.dir;
  log('TEST_STARTED', 'Dateien und Abnahmekriterien prüfen', { checks: task.checks });
  const results = [];
  async function step(name, fn) {
    signal.throwIfAborted();
    try {
      await fn();
      results.push({ name, ok: true });
    } catch (e) {
      signal.throwIfAborted();
      results.push({ name, ok: false, error: e.message });
    }
    log('TEST_OUTPUT', name, results.at(-1));
  }
  await step('git diff --cached --check', () => git(dir, ['diff', '--cached', '--check'], { signal, log }));
  for (const file of task.files) {
    await step('Struktur · ' + file, async () => {
      const s = readText(dir, file, project.protected);
      check(s.trim(), 'Leere Datei');
      if (/\.json$/i.test(file)) JSON.parse(s);
      if (/\.m?js$/i.test(file))
        await run(process.execPath, ['--check', resolveFile(dir, file)], { signal, log, cwd: dir });
    });
  }
  for (const { path, type, expected } of task.checks)
    await step(type + ' · ' + path, () => {
      const s = readText(dir, path, project.protected);
      const ok =
        type === 'json'
          ? isDeepStrictEqual(JSON.parse(s), expected)
          : type === 'contains'
            ? s.includes(expected)
            : s.trim() === expected;
      check(ok, `Erwartet ${JSON.stringify(expected)}, erhalten ${s}`);
    });
  const result = { ok: results.every((r) => r.ok), results };
  log(
    result.ok ? 'TEST_COMPLETED' : 'TEST_FAILED',
    result.ok ? 'Prüfungen bestanden' : 'Prüfung fehlgeschlagen',
    result
  );
  return result;
}

export function suiteFiles(files) {
  check(Array.isArray(files) && files.length <= 32, 'Maximal 32 Projektprüfungen');
  return [
    ...new Set(
      files.map((f) => {
        validPath(f);
        check(/^tests\/.+\.test\.m?js$/.test(f), 'Einzelne Testdateien unter tests/ angeben');
        return f;
      })
    ),
  ];
}
export const suiteKey = (t, p) => sha(JSON.stringify([t.snapshot.tree, p.nodeTests]));

// Ausschließlich nach manueller Freigabe des überprüften Worktrees. Die Modellantwort darf nie einen Befehl festlegen.
export async function runSuite(t, p, ctx) {
  const { signal, log } = ctx,
    dir = t.tree.dir;
  const files = suiteFiles(p.nodeTests);
  check(files.length, 'Keine Tests hinterlegt');
  const proof = await snapshot(t, ctx);
  check(proof.tree === t.snapshot.tree, 'Stand seit dem Review verändert');
  const flag = process.allowedNodeEnvironmentFlags.has('--permission')
    ? '--permission'
    : '--experimental-permission';
  const help = (await run(process.execPath, ['--help'], { cwd: dir, signal })).out;
  const isolate = help.includes('--test-isolation=')
    ? '--test-isolation=none'
    : '--experimental-test-isolation=none';
  for (const file of files) resolveFile(dir, file);
  const args = [flag, '--allow-fs-read=' + dir, isolate, '--test-reporter=tap', '--test', ...files];
  log('TEST_STARTED', 'Manuell freigegebene Projekttests', { tree: proof.tree, files });
  const result = await run(process.execPath, args, { cwd: dir, log, signal, timeout: 120000, allow: [1] });
  const after = await snapshot(t, ctx);
  check(after.tree === proof.tree, 'Geänderter Stand nach Test');
  const passed = Number(result.out.match(/^# pass (\d+)/m)?.[1] || 0);
  const report = {
    key: suiteKey(t, p),
    files,
    ok: result.code === 0 && passed > 0,
    passed,
    code: result.code,
    time: new Date().toISOString(),
  };
  log(report.ok ? 'TEST_COMPLETED' : 'TEST_FAILED', 'Projektprüfungen · Exit ' + report.code, {
    report,
    stdout: result.out,
    stderr: result.err,
  });
  return { ...report, output: (result.out + '\n' + result.err).slice(-2000) };
}
