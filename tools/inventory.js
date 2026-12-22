import { configuration } from '../src/config.js';
import { Core } from '../src/core.js';
const app = await new Core(configuration()).init({ probe: false });
try {
  for (const entry of app.db.list('migrations')) {
    const inv = await app.action('inventory', { id: entry.id });
    console.log(entry.name, inv.total, inv.counts);
  }
} finally {
  await app.shutdown();
}
