import { configuration } from './config.js';
import { Core } from './core.js';
import { serve } from './api.js';
import { control, openBrowser, link } from './control.js';

const cfg = configuration();
const open = process.argv.includes('--open') && cfg.openBrowser;
if (await control(cfg, open ? 'open' : 'link').catch(() => false)) {
  console.log('NEXUS läuft bereits.');
} else {
  console.log('NEXUS startet. Lokale Daten, Repository und Inventar werden geprüft …');
  const core = await new Core(cfg).init();
  try {
    const app = await serve(core);
    console.log('NEXUS · lokale Entwicklungszentrale', app.run.origin);
    console.log('Privater Startlink (nicht weitergeben)', link(app.run));
    console.log('Zum Beenden stop.cmd oder Strg+C verwenden.');
    if (open) openBrowser(app.run);
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => app.close());
  } catch (e) {
    await core.shutdown();
    throw e;
  }
}
