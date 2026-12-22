import { configuration } from '../src/config.js';
import { Core } from '../src/core.js';
import { serve } from '../src/api.js';
import { temp } from './fixture.js';

const cfg = configuration({ data: temp('browser-'), port: 0, allowSubscriptionCLI: false });
const c = await new Core(cfg).init();
const app = await serve(c);
console.log(cfg.run);
process.stdin.once('data', async () => {
  await app.close();
  process.stdin.destroy();
});
process.stdin.once('end', () => app.close());
