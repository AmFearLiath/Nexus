import { configuration } from '../src/config.js';
import { Store } from '../src/store.js';
const db = new Store(configuration().data);
console.log(db.verify(), 'Ereignisse geprüft', db.tail?.hash);
db.close();
