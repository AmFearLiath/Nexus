import fs from 'node:fs';
import path from 'node:path';
import { configuration, defaults, root } from '../src/config.js';
import { Store } from '../src/store.js';
import { adapters } from '../src/adapters.js';
import { Agents } from '../src/agents.js';
import { Orchestrator } from '../src/orchestrator.js';
import { git, inspect } from '../src/git.js';

export function temp(prefix = 'suite-') {
  fs.mkdirSync(path.join(root, '.run'), { recursive: true });
  return fs.mkdtempSync(path.join(root, '.run', prefix));
}
export async function fixture(dir = temp()) {
  const repo = path.join(dir, 'sample');
  fs.mkdirSync(repo);
  await git(repo, ['init', '-b', 'main']);
  fs.writeFileSync(path.join(repo, 'README.md'), 'Testprojekt\n');
  await git(repo, ['add', 'README.md']);
  await git(repo, ['-c', 'user.name=NEXUS', '-c', 'user.email=test@localhost', 'commit', '-m', 'Initial']);
  const cfg = configuration({
    data: path.join(dir, 'data'),
    projects: [],
    allowSubscriptionCLI: false,
    port: 0,
  });
  const project = {
    ...(await inspect(repo)),
    id: 'sample',
    name: 'Beispiel',
    integration: 'nexus/verified',
    localOnly: true,
    lead: 'local-lead',
    protected: ['reserved'],
    rules: 'Nutze nur die freigegebenen Testdateien.',
  };
  const db = new Store(cfg.data);
  const registry = adapters(cfg);
  const agents = new Agents(db, registry);
  agents.seed();
  db.log('PROJECT_CREATED', project.name, {}, { project }, [
    ['projects', project],
    [
      'settings',
      {
        ...defaults,
        id: 'global',
        temperature: 0,
        keepAlive: 0,
        timeout: 360,
        context: 4096,
        intensity: { ...defaults.intensity, planning: 'low', review: 'low' },
        maxRetries: 0,
      },
    ],
  ]);
  const engine = new Orchestrator(db, agents, cfg);
  engine.restore();
  return { cfg, project, dir, db, agents, engine, repo };
}
