import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import OrderTable from '@/components/OrderTable.vue';
import { useOrders } from '@/stores/orders';
import { makeOrder, makePage, makeSummary } from './fixtures';

const pending = makeOrder();
const inProgress = makeOrder({
  id: 1010,
  productName: 'Copper busbar',
  quantity: 700,
  status: 'In Progress',
  dueDate: '2026-12-20',
  risk: 'overdue',
  priority: { score: 90, startBy: '2026-12-18', workDays: 1.8, daysUntilDue: -2 },
  nextStatuses: ['Completed', 'Pending'],
});

async function mountTable() {
  vi.spyOn(api, 'listOrders').mockResolvedValue(makePage([inProgress, pending]));
  vi.spyOn(api, 'summary').mockResolvedValue(makeSummary());
  await useOrders().load();
  // Test utils replace TransitionGroup by default, which would leave the table without a body.
  return mount(OrderTable, { global: { stubs: { TransitionGroup: false } } });
}

beforeEach(() => setActivePinia(createPinia()));

describe('the order list', () => {
  it('shows every order with its ID, product, quantity, status and due date', async () => {
    const table = await mountTable();

    const headers = table.findAll('thead th').map((header) => header.text());
    expect(headers.slice(0, 5)).toEqual(['Order ID', 'Product name', 'Quantity', 'Status', 'Due date']);

    const rows = table.findAll('tbody tr').map((row) => row.text());
    expect(rows).toHaveLength(2);
    for (const text of ['MO-1010', 'Copper busbar', '700', 'In Progress', 'Sun 20 Dec', '2 days late']) {
      expect(rows[0]).toContain(text);
    }
    for (const text of ['MO-1032', 'Nitrile glove former, size M', '3,600', 'Pending', 'start was due 19 Dec']) {
      expect(rows[1]).toContain(text);
    }
  });

  it('starts a pending order and shows its new status at once', async () => {
    const table = await mountTable();
    const changeStatus = vi
      .spyOn(api, 'changeStatus')
      .mockResolvedValue({ ...pending, status: 'In Progress', nextStatuses: ['Completed', 'Pending'] });

    await table.get('[aria-label="Start MO-1032, Nitrile glove former, size M"]').trigger('click');
    await flushPromises();

    expect(changeStatus).toHaveBeenCalledExactlyOnceWith(1032, 'In Progress');
    expect(table.findAll('tbody tr')[1]!.text()).toContain('In Progress');
  });

  it('cannot complete an order with a double click on Start', async () => {
    const table = await mountTable();
    const changeStatus = vi
      .spyOn(api, 'changeStatus')
      .mockResolvedValue({ ...pending, status: 'In Progress', nextStatuses: ['Completed', 'Pending'] });
    const button = table.get('[aria-label^="Start MO-1032"]');

    await button.trigger('click');
    await flushPromises();
    await button.trigger('click');

    expect(button.text()).toBe('Pause');
    expect(changeStatus.mock.calls.map(([, status]) => status)).toEqual(['In Progress', 'Pending']);
  });

  it('tells assistive technology how the list is sorted', async () => {
    const table = await mountTable();
    const sorted = table.findAll('[aria-sort]');
    expect(sorted.map((header) => header.text())).toEqual(['Priority']);

    await table
      .findAll('thead button')
      .find((button) => button.text() === 'Due date')!
      .trigger('click');
    expect(api.listOrders).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'dueDate' }));
    expect(table.get('[aria-sort="ascending"]').text()).toBe('Due date');
  });
});
