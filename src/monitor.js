import fs from 'node:fs';
import os from 'node:os';
import { executable, run } from './process.js';

function cpuTicks() {
  const cpus = os.cpus();
  return {
    all: cpus.reduce((n, c) => n + Object.values(c.times).reduce((a, b) => a + b), 0),
    idle: cpus.reduce((n, c) => n + c.times.idle, 0),
  };
}
export class Monitor {
  constructor(dir) {
    this.dir = dir;
    this.prev = cpuTicks();
    this.gpu = null;
  }
  async sample() {
    const nvidia = executable('nvidia-smi');
    if (nvidia) {
      try {
        const { out } = await run(
          nvidia,
          ['--query-gpu=name,memory.used,memory.total,utilization.gpu', '--format=csv,noheader,nounits'],
          { timeout: 4000 }
        );
        const [name, used, total, load] = out.trim().split('\n')[0].split(', ');
        this.gpu = { name, used: +used, total: +total, load: +load };
      } catch {
        this.gpu = null;
      }
    }
    const now = cpuTicks();
    const diff = now.all - this.prev.all;
    this.cpu = diff ? Math.round((1 - (now.idle - this.prev.idle) / diff) * 100) : null;
    this.prev = now;
  }
  current() {
    const disk = fs.statfsSync(this.dir);
    return {
      cpu: this.cpu,
      gpu: this.gpu,
      ram: os.totalmem(),
      free: os.freemem(),
      cores: os.cpus().length,
      uptime: Math.round(process.uptime()),
      rss: process.memoryUsage().rss,
      space: disk.bavail * disk.bsize,
      version: process.version,
    };
  }
}
export function statistics(tasks) {
  const byAgent = {};
  for (const t of tasks.filter((x) => x.worker)) {
    const row = (byAgent[t.worker.id] ??= { total: 0, done: 0, blocked: 0, corrections: 0, tests: 0 });
    row.total++;
    if (['completed', 'reviewed', 'integrated'].includes(t.status)) row.done++;
    if (t.status === 'blocked') row.blocked++;
    row.corrections += t.corrections;
    if (t.tests) row.tests++;
  }
  return byAgent;
}
