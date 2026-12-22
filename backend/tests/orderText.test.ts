import { describe, expect, it } from 'vitest';
import { readOrderText } from '../src/orders/orderText.ts';

const TODAY = '2026-12-22'; // a Tuesday

describe('reading an order from a sentence', () => {
  it.each([
    ['1,200 hydraulic valve bodies by Friday', 'Hydraulic valve bodies', 1200, '2026-12-25'],
    ['500 ergonomic chairs, delivery by end of June', 'Ergonomic chairs', 500, '2027-06-30'],
    ['we need 86k nitrile gloves size M before 5 Jan', 'Nitrile gloves size M', 86_000, '2027-01-05'],
    ['please make 40 steel brackets in 3 days', 'Steel brackets', 40, '2026-12-25'],
    ['2 dozen conveyor rollers by end of the month', 'Conveyor rollers', 24, '2026-12-31'],
    ['gasket set 250 units next Monday', 'Gasket set', 250, '2026-12-28'],
    ['60 units of drive shaft on 2027-01-15', 'Drive shaft', 60, '2027-01-15'],
  ])('%s', async (text, productName, quantity, dueDate) => {
    expect(await readOrderText(text, TODAY)).toEqual({ productName, quantity, dueDate });
  });

  it('leaves numbers that belong to the product alone', async () => {
    expect(await readOrderText('M8 bolts x 500 tomorrow', TODAY)).toMatchObject({
      productName: 'M8 bolts',
      quantity: 500,
    });
    expect(await readOrderText('12 mm bolts, 500 pcs', TODAY)).toMatchObject({
      productName: '12 mm bolts',
      quantity: 500,
    });
    expect(await readOrderText('3-inch clamps', TODAY)).toMatchObject({ productName: '3-inch clamps', quantity: null });
  });

  it('reads dates the way Malaysia writes them: day first', async () => {
    expect(await readOrderText('90 motors by 5/1', TODAY)).toMatchObject({ dueDate: '2027-01-05' });
  });

  it('takes "Jan 30" as a day, not as January 2030', async () => {
    expect(await readOrderText('20 pump housings by Jan 30', TODAY)).toMatchObject({ dueDate: '2027-01-30' });
  });

  it('keeps words such as "order" when they are part of the product', async () => {
    expect(await readOrderText('Produce 30 order pickers', TODAY)).toMatchObject({ productName: 'Order pickers' });
  });

  it('reports what it could not find instead of guessing', async () => {
    expect(await readOrderText('palm oil filters', TODAY)).toEqual({
      productName: 'Palm oil filters',
      quantity: null,
      dueDate: null,
    });
    expect(await readOrderText('300', TODAY)).toEqual({ productName: null, quantity: 300, dueDate: null });
  });
});
