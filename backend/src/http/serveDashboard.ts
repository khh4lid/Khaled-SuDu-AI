import { join } from 'node:path';
import express, { Router } from 'express';

/** Serves the built dashboard, so that one process and one address are enough to run everything. */
export function serveDashboard(directory: string): Router {
  const router = Router();
  // File names under /assets contain a hash of their contents, so browsers can keep them for good.
  router.use('/assets', express.static(join(directory, 'assets'), { immutable: true, maxAge: '1y' }));
  router.use(express.static(directory));
  return router;
}
