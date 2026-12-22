import { existsSync } from 'node:fs';
import { createApplication } from './application.ts';
import { loadConfig, readEnvironment } from './config.ts';
import { hasOrders, loadDemoData } from './database/demoData.ts';

const config = loadConfig(readEnvironment());
const { app, db, calendar } = createApplication(config);

if (config.seedDemoData && !hasOrders(db)) {
  await loadDemoData(db, { today: calendar.today(), unitsPerDay: config.unitsPerDay });
}

const server = app.listen(config.port, (error) => {
  if (error) {
    const portInUse = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
    console.error(portInUse ? `Port ${config.port} is in use. Set another PORT in backend/.env.` : error);
    process.exit(1);
  }
  const what = existsSync(config.dashboardDirectory) ? 'Dashboard and API' : 'API';
  console.log(`${what} ready on http://localhost:${config.port}`);
});

/** Lets requests in progress finish, ends the live-update streams, then closes the database. */
function shutDown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => server.closeAllConnections(), 1000).unref();
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
