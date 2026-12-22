import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

async function signIn(page: Page, email = 'aisha@takt.demo') {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('row').nth(1)).toBeVisible();
}

const rowOf = (page: Page, product: string) => page.getByRole('row').filter({ hasText: product });

test('describe an order, create it, start it and complete it', async ({ page }) => {
  await signIn(page);

  await page.getByLabel('Describe it in your own words').fill('4,800 brake calipers in 3 days');
  await page.getByRole('button', { name: 'Fill in the form' }).click();
  await expect(page.getByLabel('Product name')).toHaveValue('Brake calipers');
  await expect(page.getByLabel('Quantity')).toHaveValue('4800');
  await page.getByRole('button', { name: 'Create order' }).click();

  // So much work in so little time makes it the most urgent order, which the tag picks up as well.
  const row = rowOf(page, 'Brake calipers');
  await expect(row).toContainText('Pending');
  await expect(page.getByRole('region', { name: 'Start this next' })).toContainText('Brake calipers');

  await row.getByRole('button', { name: /^Start/ }).click();
  await expect(row).toContainText('In Progress');
  await row.getByRole('button', { name: /^Complete/ }).click();
  await expect(row).toBeHidden();

  await page.getByRole('button', { name: /Completed/ }).click();
  await expect(rowOf(page, 'Brake calipers')).toContainText('Completed');
});

test('a change made by one manager appears on the other screens', async ({ page, browser }) => {
  await signIn(page);
  const daniel = await openAs(browser, 'daniel@takt.demo');

  await rowOf(page, 'Conveyor roller, 600 mm')
    .getByRole('button', { name: /^Start/ })
    .click();

  await expect(rowOf(daniel, 'Conveyor roller, 600 mm')).toContainText('In Progress');
  await expect(daniel.getByText(/Aisha Rahman started MO-\d+\./)).toBeVisible();
});

test('the dashboard recovers by itself after losing the connection', async ({ page, context }) => {
  await signIn(page);
  await expect(page.getByText('Live', { exact: true })).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: /Overdue/ }).click();
  await expect(page.getByRole('alert')).toContainText("Can't reach the server");

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('row').nth(1)).toBeVisible();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
});

test('everything works from the keyboard, and focus is never lost', async ({ page }) => {
  await signIn(page);
  const press = (key: string) => page.keyboard.press(key);

  await page.reload();
  await expect(page.getByRole('row').nth(1)).toBeVisible();
  await press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to orders' })).toBeFocused();

  await page.getByLabel('Describe it in your own words').focus();
  await page.keyboard.type('90 keyboard trays by Friday');
  await press('Enter');
  await expect(page.getByRole('button', { name: 'Create order' })).toBeFocused();
  await press('Enter');
  await expect(rowOf(page, 'Keyboard trays')).toBeVisible();
  await expect(page.getByLabel('Describe it in your own words')).toBeFocused();

  // Starting an order from the tag replaces the tag, together with the button that had the focus.
  const startOrder = page.getByRole('button', { name: 'Start order' });
  await startOrder.focus();
  await press('Enter');
  await expect(page.getByRole('heading', { name: 'Start this next' })).toBeFocused();

  // Starting an order takes it out of the Pending view, together with the button that had the focus.
  await page.getByRole('button', { name: /Pending/ }).click();
  await rowOf(page, 'Keyboard trays')
    .getByRole('button', { name: /^Start/ })
    .focus();
  await press('Enter');
  await expect(rowOf(page, 'Keyboard trays')).toBeHidden();
  await expect(page.getByRole('region', { name: 'Orders' })).toBeFocused();
});

test('the address keeps the view, and an expired session returns to sign-in', async ({ page, context }) => {
  await signIn(page);
  await page.getByRole('button', { name: /At risk/ }).click();
  await expect(page).toHaveURL('/?view=at-risk');

  await page.reload();
  await expect(page.getByRole('button', { name: /At risk/ })).toHaveAttribute('aria-pressed', 'true');

  await context.clearCookies();
  await page.getByRole('button', { name: /Overdue/ }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('on a phone, the reason behind a priority is wide enough to read', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);

  await page
    .getByRole('button', { name: /^Priority \d+/ })
    .nth(2)
    .click();
  const box = await page.locator(':popover-open').boundingBox();
  expect(box!.width).toBeGreaterThan(240);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});

test('has no detectable accessibility problems in any state', async ({ page }) => {
  const check = async (state: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    expect(
      violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`),
      state,
    ).toEqual([]);
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await check('sign-in page');

  await signIn(page);
  await check('open orders');

  await page.getByRole('button', { name: 'Create order' }).click();
  await expect(page.getByText('Enter a product name.')).toBeVisible();
  await check('form with errors');

  await page
    .getByRole('button', { name: /^Priority \d+/ })
    .first()
    .click();
  await expect(page.locator(':popover-open')).toContainText('so it should have started by');
  await check('priority explanation');

  await page.getByRole('button', { name: /Completed/ }).click();
  await expect(page.getByText(/^Finished/).first()).toBeVisible();
  await check('completed orders');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /Open/ }).click();
  await expect(page.getByLabel('Sort')).toBeVisible();
  await check('phone layout');
});

async function openAs(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  return page;
}
