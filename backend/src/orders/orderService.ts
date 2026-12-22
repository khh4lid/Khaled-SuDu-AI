import type { NewOrder, Order, OrderDraft, OrdersPage, OrderStatus, OrderSummary } from '../../../shared/contracts.ts';
import { conflict, invalidInput, notFound } from '../errors.ts';
import type { EventBus } from '../events/eventBus.ts';
import type { PlantCalendar } from '../plantCalendar.ts';
import { assessRisk, describePriority, startByDayNumber } from './orderPriority.ts';
import { orderReference, type OrderQuery, type OrderRepository, type StoredOrder } from './orderRepository.ts';
import { canChangeStatus, nextStatuses } from './orderStatus.ts';
import type { OrderTextReader } from './orderText.ts';

interface Dependencies {
  orders: OrderRepository;
  events: EventBus;
  calendar: PlantCalendar;
  readText: OrderTextReader;
  /** The plant's average output. It turns a quantity into days of work. */
  unitsPerDay: number;
}

export type OrderService = ReturnType<typeof createOrderService>;

/** The business rules for production orders. It knows nothing about HTTP or SQL. */
export function createOrderService({ orders, events, calendar, readText, unitsPerDay }: Dependencies) {
  /** Adds everything that depends on today's date, which is why none of it is stored. */
  function present(order: StoredOrder, today = calendar.today()): Order {
    return {
      id: order.id,
      reference: orderReference(order.id),
      productName: order.productName,
      quantity: order.quantity,
      status: order.status,
      dueDate: order.dueDate,
      completedOn: order.status === 'Completed' ? calendar.dayOf(new Date(order.updatedAt)) : null,
      risk: assessRisk(order, today),
      priority: describePriority(order, today),
      nextStatuses: nextStatuses(order.status),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  async function find(id: number): Promise<StoredOrder> {
    const order = await orders.findById(id);
    if (!order) throw notFound(`There is no order ${orderReference(id)}.`);
    return order;
  }

  return {
    async list(query: Omit<OrderQuery, 'today'>): Promise<OrdersPage> {
      const today = calendar.today();
      const result = await orders.list({ ...query, today });
      return {
        data: result.orders.map((order) => present(order, today)),
        page: { total: result.total, limit: query.limit, nextCursor: result.nextCursor },
      };
    },

    async summarize(): Promise<OrderSummary> {
      const today = calendar.today();
      const [counts, nextUp] = await Promise.all([orders.count(today), orders.findNextUp()]);
      return { today, counts, nextUp: nextUp && present(nextUp, today) };
    },

    async get(id: number): Promise<Order> {
      return present(await find(id));
    },

    async create(input: NewOrder, actor: string): Promise<Order> {
      if (input.dueDate < calendar.today()) {
        throw invalidInput({ dueDate: 'The due date has already passed. Pick today or later.' });
      }
      const startByDay = startByDayNumber(input.dueDate, input.quantity, unitsPerDay);
      const { order, event } = await orders.insert({ ...input, startByDay }, actor);
      events.publish(event);
      return present(order);
    },

    async changeStatus(id: number, to: OrderStatus, actor: string): Promise<Order> {
      const { status: from } = await find(id);
      if (from === to) throw conflict(`${orderReference(id)} is already ${to}.`);
      if (!canChangeStatus(from, to)) throw conflict(`${orderReference(id)} is ${from}, so it can't move to ${to}.`);

      const change = await orders.changeStatus(id, from, to, actor);
      if (!change)
        throw conflict(`Someone else just changed ${orderReference(id)}. Check its new status and try again.`);
      events.publish(change.event);
      return present(change.order);
    },

    async draftFromText(text: string): Promise<OrderDraft> {
      return readText(text, calendar.today());
    },
  };
}
