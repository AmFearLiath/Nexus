import path from 'node:path';
import fs from 'node:fs';
import { check } from './security.js';
import { run, executable } from './process.js';
import { Ollama } from './ollama.js';

export const initialAgents = [
  ['astra', 'Astra', 'codex', ['lead', 'review', 'worker'], '', 'Architektur und Entwicklungsleitung', 95],
  ['claude', 'Claude', 'claude', ['worker', 'review'], '', 'Implementierung und Fehleranalyse', 85],
  ['gemini', 'Gemini', 'gemini', ['worker', 'review'], '', 'Editoren, Assets und Tests', 75],
  [
    'local-lead',
    'Lokale Leitung',
    'ollama',
    ['lead', 'review'],
    'Gemma4-26B-MoE:latest',
    'Lokale Planung und Prüfung',
    80,
  ],
  ['local-worker', 'Gemma 4', 'ollama', ['worker'], 'Gemma4-26B-MoE:latest', 'Lokale Umsetzung', 85],
  [
    'sara',
    'Sara',
    'ollama',
    ['worker', 'review', 'lead'],
    'Sara:latest',
    'Unabhängige Prüfung und Kontext',
    78,
  ],
].map(([id, name, adapter, roles, model, description, priority]) => ({
  id,
  name,
  adapter,
  roles,
  model,
  description,
  priority,
  enabled: true,
  prompt: '',
  skills: [],
}));

function locate(name) {
  const bin = executable(name);
  if (bin) return [bin, []];
  const pkg = { claude: '@anthropic-ai/claude-code/cli.js', gemini: '@google/gemini-cli/dist/index.js' }[
    name
  ];
  if (pkg && process.env.APPDATA) {
    const cli = path.join(process.env.APPDATA, 'npm/node_modules', pkg);
    if (fs.existsSync(cli)) return [process.execPath, [cli]];
  }
}

export function adapters(config) {
  const local = new Ollama(config);
  const cwd = path.join(config.data, 'cli');
  fs.mkdirSync(cwd, { recursive: true });
  function cli(name, spec) {
    const cmd = locate(name);
    const exec = (args, opt) => run(cmd[0], [...cmd[1], ...args], { cwd, ...opt });
    return {
      async detect() {
        const ui = path.join(
          process.env.LOCALAPPDATA || '',
          'Programs/Antigravity IDE/bin/antigravity-ide.cmd'
        );
        if (!cmd)
          return {
            online: false,
            reason:
              name === 'gemini' && fs.existsSync(ui)
                ? 'Nur Antigravity IDE · keine prüfbare Antwortschnittstelle'
                : 'Nicht installiert',
          };
        const base = { path: cmd[1][0] || cmd[0], online: false, auth: 'unbekannt' };
        try {
          const version = await exec(['--version'], { timeout: 8000 });
          base.version = version.out.trim();
          const help = (await exec(spec.help, { timeout: 8000 })).out;
          if (!spec.flags.every((flag) => help.includes(flag)))
            return { ...base, reason: 'CLI unterstützt erforderliche Schutzoptionen nicht' };
          const registered = await spec.auth(exec);
          if (!registered) return { ...base, reason: 'Keine bestätigte Abo-Anmeldung' };
          return {
            ...base,
            auth: 'Abo bestätigt',
            online: config.allowSubscriptionCLI === true,
            reason: config.allowSubscriptionCLI ? '' : 'Abo-CLI deaktiviert',
          };
        } catch (e) {
          return { ...base, reason: e.message.slice(0, 240) };
        }
      },
      async invoke(req) {
        check(config.allowSubscriptionCLI === true && cmd, 'CLI gesperrt');
        check(await spec.auth(exec), 'Kein Abo bestätigt');
        const { out } = await exec(spec.args(req), {
          signal: req.signal,
          timeout: req.settings.timeout * 1000,
          input: req.prompt,
          log: req.log,
        });
        return spec.result(out);
      },
    };
  }
  return {
    ollama: local,
    codex: cli('codex', {
      help: ['exec', '--help'],
      flags: ['--ignore-user-config', '--no-subagents', '--ephemeral', '--json', '--sandbox'],
      auth: async (exec) => {
        const r = await exec(['login', 'status'], { timeout: 8000 });
        return /logged in using chatgpt/i.test(r.out + r.err);
      },
      args: ({ model }) => [
        'exec',
        '--json',
        '--skip-git-repo-check',
        '--ephemeral',
        '--ignore-user-config',
        '--no-subagents',
        '--sandbox',
        'read-only',
        '--disable',
        'shell_tool',
        '--disable',
        'multi_agent_v2',
        '-c',
        'web_search="disabled"',
        ...(model.id ? ['--model', model.id] : []),
        '-',
      ],
      result: (out) =>
        out
          .trim()
          .split('\n')
          .map((l) => JSON.parse(l))
          .filter((x) => x.type === 'item.completed' && x.item?.type === 'agent_message')
          .at(-1)?.item.text,
    }),
    claude: cli('claude', {
      help: ['--help'],
      flags: [
        '--tools ',
        '--strict-mcp-config',
        '--no-session-persistence',
        '--output-format',
        '--setting-sources',
      ],
      auth: async (exec) => {
        const s = JSON.parse((await exec(['auth', 'status', '--json'])).out);
        return s.loggedIn && s.authMethod === 'claude.ai' && ['max', 'pro'].includes(s.subscriptionType);
      },
      args: ({ model }) => [
        '-p',
        '--tools',
        '',
        '--setting-sources',
        '',
        '--strict-mcp-config',
        '--no-session-persistence',
        '--output-format',
        'json',
        ...(model.id ? ['--model', model.id] : []),
      ],
      result: (out) => JSON.parse(out).result,
    }),
    gemini: cli('gemini', {
      help: ['--help'],
      flags: ['--prompt', '--output-format', '--approval-mode'],
      // Bis die CLI eine Abo-Anmeldung und die Werkzeuggrenze nachweist, wird kein Prompt versandt.
      auth: async () => false,
      args: () => [
        '--prompt',
        'Beantworte nur die Eingabe über stdin als JSON.',
        '--output-format',
        'json',
        '--approval-mode',
        'plan',
      ],
      result: (out) => JSON.parse(out).response,
    }),
  };
}
