import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/api/client';
import NewOrderForm from '@/components/NewOrderForm.vue';
import { useNotices } from '@/stores/notices';
import { useOrders } from '@/stores/orders';
import { makeOrder, makeSummary } from './fixtures';

const mountForm = () => mount(NewOrderForm, { attachTo: document.body });
type Form = ReturnType<typeof mountForm>;

const valueOf = (form: Form, id: string) => (form.get(`#${id}`).element as HTMLInputElement).value;

beforeEach(() => {
  setActivePinia(createPinia());
  useOrders().summary = makeSummary();
  document.body.innerHTML = '';
});

describe('creating an order', () => {
  it('sends the details, confirms, and is ready for the next one', async () => {
    const createOrder = vi.spyOn(api, 'createOrder').mockResolvedValue(makeOrder({ id: 1045 }));
    const form = mountForm();

    await form.get('#product-name').setValue('Hydraulic valve body');
    await form.get('#quantity').setValue('1200');
    await form.get('#due-date').setValue('2026-12-25');
    await form.get('form.details').trigger('submit');
    await flushPromises();

    expect(createOrder).toHaveBeenCalledExactlyOnceWith({
      productName: 'Hydraulic valve body',
      quantity: 1200,
      dueDate: '2026-12-25',
    });
    expect(useNotices().notices[0]!.text).toBe('MO-1045 created: it should have started by Sat 19 Dec.');
    expect(valueOf(form, 'product-name')).toBe('');
  });

  it("shows the server's message beside each field and moves to the first one", async () => {
    vi.spyOn(api, 'createOrder').mockRejectedValue(
      new ApiError(400, 'Quantity must be at least 1.', {
        quantity: 'Quantity must be at least 1.',
        dueDate: 'Enter a due date.',
      }),
    );
    const form = mountForm();

    await form.get('form.details').trigger('submit');
    await flushPromises();

    const quantity = form.get('#quantity');
    expect(quantity.attributes('aria-invalid')).toBe('true');
    expect(form.get(`#${quantity.attributes('aria-describedby')}`).text()).toBe('Quantity must be at least 1.');
    expect(form.get('#due-date-problem').text()).toBe('Enter a due date.');
    expect(form.get('#product-name').attributes('aria-invalid')).toBe('false');
    expect(document.activeElement).toBe(quantity.element);
  });

  it('keeps what was typed when the server cannot be reached', async () => {
    vi.spyOn(api, 'createOrder').mockRejectedValue(new ApiError(0, "Can't reach the server."));
    const form = mountForm();

    await form.get('#product-name').setValue('Hydraulic valve body');
    await form.get('form.details').trigger('submit');
    await flushPromises();

    expect(form.get('[role="alert"]').text()).toBe("Can't reach the server.");
    expect(valueOf(form, 'product-name')).toBe('Hydraulic valve body');
  });
});

describe('describing an order in your own words', () => {
  it('fills in the form and leaves the decision to the person', async () => {
    vi.spyOn(api, 'draftOrder').mockResolvedValue({
      productName: 'Ergonomic chairs',
      quantity: 500,
      dueDate: '2027-06-30',
    });
    const createOrder = vi.spyOn(api, 'createOrder');
    const form = mountForm();

    await form.get('#description').setValue('500 ergonomic chairs by end of June');
    await form.get('form.describe').trigger('submit');
    await flushPromises();

    expect(['product-name', 'quantity', 'due-date'].map((id) => valueOf(form, id))).toEqual([
      'Ergonomic chairs',
      '500',
      '2027-06-30',
    ]);
    expect(createOrder).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe('Create order');
  });

  it('says what is missing and moves there', async () => {
    vi.spyOn(api, 'draftOrder').mockResolvedValue({ productName: 'Palm oil filters', quantity: null, dueDate: null });
    const form = mountForm();

    await form.get('#description').setValue('palm oil filters');
    await form.get('form.describe').trigger('submit');
    await flushPromises();

    expect(form.get('[role="status"]').text()).toBe('No quantity or due date found. Please add it below.');
    expect(document.activeElement).toBe(form.get('#quantity').element);
  });
});
