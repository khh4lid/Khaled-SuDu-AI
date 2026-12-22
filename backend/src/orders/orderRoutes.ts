import { Router, type Response } from 'express';
import { currentSession } from '../auth/requireSession.ts';
import { parse } from '../http/parse.ts';
import {
  changeStatusSchema,
  createOrderSchema,
  listOrdersSchema,
  orderIdSchema,
  orderTextSchema,
} from './orderSchemas.ts';
import type { OrderService } from './orderService.ts';

const actorName = (res: Response) => currentSession(res).user.name;

/** Translates HTTP to the order service and back. Express passes any error on to the handler. */
export function orderRoutes(service: OrderService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { status: statuses, ...query } = parse(listOrdersSchema, req.query);
    res.json(await service.list({ ...query, statuses }));
  });

  router.post('/', async (req, res) => {
    const order = await service.create(parse(createOrderSchema, req.body), actorName(res));
    res.status(201).location(`/api/orders/${order.id}`).json(order);
  });

  router.get('/summary', async (_req, res) => {
    res.json(await service.summarize());
  });

  router.post('/draft', async (req, res) => {
    const { text } = parse(orderTextSchema, req.body);
    res.json(await service.draftFromText(text));
  });

  router.get('/:id', async (req, res) => {
    const { id } = parse(orderIdSchema, req.params);
    res.json(await service.get(id));
  });

  router.patch('/:id', async (req, res) => {
    const { id } = parse(orderIdSchema, req.params);
    const { status } = parse(changeStatusSchema, req.body);
    res.json(await service.changeStatus(id, status, actorName(res)));
  });

  return router;
}
