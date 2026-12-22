import express from 'express';
import helmet from 'helmet';
import { authRoutes } from './auth/authRoutes.ts';
import { requireSession } from './auth/requireSession.ts';
import { createSessions } from './auth/sessions.ts';
import { createSqliteUserRepository } from './auth/userRepository.ts';
import type { Config } from './config.ts';
import { openDatabase } from './database/database.ts';
import { notFound } from './errors.ts';
import { createInProcessEventBus } from './events/eventBus.ts';
import { eventRoutes } from './events/eventRoutes.ts';
import { errorHandler } from './http/errorHandler.ts';
import { logAsJson, requestLog } from './http/requestLog.ts';
import { serveDashboard } from './http/serveDashboard.ts';
import { orderRoutes } from './orders/orderRoutes.ts';
import { createOrderService } from './orders/orderService.ts';
import { readOrderText } from './orders/orderText.ts';
import { createSqliteOrderRepository } from './orders/sqliteOrderRepository.ts';
import { createPlantCalendar } from './plantCalendar.ts';

/**
 * Builds the whole API from its parts. This is the only file that decides which implementation is
 * used where: swapping SQLite for PostgreSQL, or the text reader for a language model, happens here.
 */
export function createApplication(config: Config, { now = () => new Date(), log = logAsJson } = {}) {
  const db = openDatabase(config.databaseFile);
  const calendar = createPlantCalendar(config.plantTimeZone, now);
  const events = createInProcessEventBus();
  const sessions = createSessions(config.jwtSecret, now);
  const orders = createSqliteOrderRepository(db, now);
  const orderService = createOrderService({
    orders,
    events,
    calendar,
    readText: readOrderText,
    unitsPerDay: config.unitsPerDay,
  });

  const app = express();
  app.set('trust proxy', config.trustedProxies);
  app.use(requestLog(log));
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'font-src': ["'self'"],
          'style-src': ["'self'"],
          // Helmet turns this on by default, but it breaks plain http://localhost in Safari.
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(createSqliteUserRepository(db), sessions));
  app.use('/api/orders', requireSession(sessions), orderRoutes(orderService));
  app.use('/api/events', requireSession(sessions), eventRoutes({ events, eventsAfter: orders.eventsAfter, now }));
  app.use('/api', () => {
    throw notFound('There is no such endpoint.');
  });
  app.use(serveDashboard(config.dashboardDirectory));
  app.use(() => {
    throw notFound('There is no such page.');
  });
  app.use(errorHandler(log));

  return { app, db, calendar };
}
