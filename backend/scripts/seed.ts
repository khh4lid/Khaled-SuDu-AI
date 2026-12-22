// Resets the database to fresh demo data, dated from today: npm run seed
import { loadConfig, readEnvironment } from '../src/config.ts';
import { openDatabase } from '../src/database/database.ts';
import { loadDemoData } from '../src/database/demoData.ts';
import { createPlantCalendar } from '../src/plantCalendar.ts';

const config = loadConfig(readEnvironment());
const db = openDatabase(config.databaseFile);
const today = createPlantCalendar(config.plantTimeZone).today();

await loadDemoData(db, { today, unitsPerDay: config.unitsPerDay });
const { orders } = db.prepare('SELECT count(*) AS orders FROM orders').get() as { orders: number };
db.close();

console.log(`Loaded ${orders} demo orders, dated from ${today}, into ${config.databaseFile}`);
