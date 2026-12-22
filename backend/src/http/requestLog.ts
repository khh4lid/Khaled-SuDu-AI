import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export type Log = (entry: Record<string, unknown>) => void;

/** One line of JSON per entry, which log tools can search without extra parsing. */
export const logAsJson: Log = (entry) => console.log(JSON.stringify({ time: new Date().toISOString(), ...entry }));

/** Gives each request an id that appears in the log, in the response and in any error message. */
export function requestLog(log: Log): RequestHandler {
  return (req, res, next) => {
    const startedAt = performance.now();
    const requestId = req.get('x-request-id') ?? randomUUID();
    res.locals.requestId = requestId;
    res.set('x-request-id', requestId);

    res.on('close', () => {
      const ms = Math.round((performance.now() - startedAt) * 10) / 10;
      log({
        level: 'info',
        requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        ms,
      });
    });
    next();
  };
}
