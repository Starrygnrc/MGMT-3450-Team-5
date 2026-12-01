import { test, expect } from '@playwright/test';

async function openAppointments(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Today’s Appointments', exact: true })).toBeVisible();
}

test('daily schedule is chronological with correct counts, services, and guest indicators', async ({ page }) => {
  await openAppointments(page);
  await expect(page.locator('.appointment-time time')).toHaveText([
    '9:00 AM', '9:45 AM', '10:30 AM', '11:45 AM', '2:00 PM', '4:00 PM',
  ]);
  for (const [label, count] of [
    ['Total appointments today', '6'], ['First-time guests', '2'],
    ['Standing reservations', '2'], ['Appointments requiring preparation', '2'],
  ]) {
    await expect(page.getByRole('article', { name: label, exact: true }).locator('strong')).toHaveText(count);
  }
  await expect(page.locator('.appointment-first')).toHaveText(['First-time guest', 'First-time guest']);
  await expect(page.locator('.appointment-standing')).toHaveText([
    'Standing reservation · Every week', 'Standing reservation · Every two weeks',
  ]);
  await expect(page.locator('.appointment-preparation')).toHaveText(['Preparation needed', 'Preparation needed']);
  const preparationAppointments = page.locator('.appointment-card').filter({ has: page.locator('.appointment-preparation') });
  await expect(preparationAppointments.locator('h3')).toHaveText(['Avery Linden', 'Jules Rowan']);
  await expect(preparationAppointments.locator('.appointment-service')).toHaveText([
    'Private Shopping Experience', 'Private Shopping Experience',
  ]);
  const robin = page.locator('.appointment-card').filter({ has: page.getByRole('heading', { name: 'Robin Ashford', exact: true }) });
  await expect(robin.locator('.appointment-preparation')).toHaveCount(0);
  await expect(page.locator('.appointment-service')).toHaveText([
    'Salt Cave Session', 'LightStim Red Light Session', 'LightStim Red Light Session',
    'Private Shopping Experience', 'Salt Cave Session', 'Private Shopping Experience',
  ]);
  await expect(page.locator('.appointment-status')).toHaveText([
    'Status: Checked in', 'Status: Confirmed', 'Status: Confirmed',
    'Status: Confirmed', 'Status: Awaiting confirmation', 'Status: Confirmed',
  ]);
  await expect(page.locator('.appointment-disclaimer')).toContainText('not connected to the public website');
});

test('service filter combines with visit type and reset restores the full schedule', async ({ page }) => {
  await openAppointments(page);
  await page.getByLabel('Service', { exact: true }).selectOption('Private Shopping Experience');
  await expect(page.locator('.appointment-information h3')).toHaveText(['Avery Linden', 'Jules Rowan']);
  await page.getByLabel('Visit type', { exact: true }).selectOption('preparation');
  await expect(page.locator('.appointment-information h3')).toHaveText(['Avery Linden', 'Jules Rowan']);
  await page.getByLabel('Visit type', { exact: true }).selectOption('first');
  await expect(page.locator('.appointment-information h3')).toHaveText(['Avery Linden']);
  await expect(page.locator('.appointment-result-count')).toHaveText('Showing 1 of 6 appointments');
  await expect(page.getByRole('article', { name: 'Total appointments today', exact: true }).locator('strong')).toHaveText('6');
  await page.getByLabel('Visit type', { exact: true }).selectOption('standing');
  await expect(page.locator('.appointment-card')).toHaveCount(0);
  await expect(page.getByText('No appointments match these filters.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await expect(page.locator('.appointment-empty')).toHaveCount(0);
  await expect(page.getByLabel('Service', { exact: true })).toHaveValue('all');
  await expect(page.getByLabel('Visit type', { exact: true })).toHaveValue('all');
});

test('all service and visit-type choices select the appropriate guests', async ({ page }) => {
  await openAppointments(page);
  for (const [service, names] of [
    ['Salt Cave Session', ['Morgan Vale', 'Robin Ashford']],
    ['LightStim Red Light Session', ['Casey Wren', 'Ellis Marlow']],
  ]) {
    await page.getByLabel('Service', { exact: true }).selectOption(service);
    await expect(page.locator('.appointment-information h3')).toHaveText(names);
  }
  await page.getByLabel('Service', { exact: true }).selectOption('all');
  for (const [type, names] of [
    ['first', ['Casey Wren', 'Avery Linden']],
    ['returning', ['Morgan Vale', 'Ellis Marlow', 'Robin Ashford', 'Jules Rowan']],
    ['standing', ['Ellis Marlow', 'Robin Ashford']],
    ['preparation', ['Avery Linden', 'Jules Rowan']],
  ]) {
    await page.getByLabel('Visit type', { exact: true }).selectOption(type);
    await expect(page.locator('.appointment-information h3')).toHaveText(names);
  }
});

test('complete preparation notes can be opened and closed with the keyboard', async ({ page }) => {
  await openAppointments(page);
  for (const [guest, preparation] of [
    ['Avery Linden', 'pull three accessory options and set aside a browsing area'],
    ['Jules Rowan', 'Prefers simple gold-tone accessories and earth-tone scarves. Pull a few options before arrival'],
  ]) {
    const appointment = page.locator('.appointment-card').filter({ has: page.getByRole('heading', { name: guest, exact: true }) });
    const notes = appointment.locator('.appointment-notes p');
    await expect(notes).toBeHidden();
    await appointment.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(notes).toBeVisible();
    await expect(notes).toContainText(preparation);
    await page.keyboard.press('Enter');
    await expect(notes).toBeHidden();
  }
});

test('appointments preserve existing data and navigation without browser errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Add customer', exact: true }).click();
  await page.getByLabel('Full name').fill('Fictional Demo Guest');
  await page.getByLabel('Customer preference', { exact: true }).fill('Gift accessories');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const storedBefore = await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'));
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appointments', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Salt Glow home', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Good things start with connection.' })).toBeVisible();
  for (const [button, heading] of [
    ['Customers', 'Know your community.'], ['Appointments', 'Today’s Appointments'],
    ['Campaigns', 'A little inspiration. A lasting impression.'], ['Follow-ups', 'Keep the conversation glowing.'],
  ]) {
    await page.getByRole('button', { name: new RegExp(`^${button}`) }).first().click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'))).toBe(storedBefore);
  expect(errors).toEqual([]);
});

test('mobile dashboard, filters, notes, and wrapped navigation remain usable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 320, height: 844 });
  await openAppointments(page);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('button', { name: 'Appointments', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await page.getByLabel('Visit type', { exact: true }).selectOption('preparation');
  const notes = page.locator('.appointment-notes').first();
  await notes.locator('summary').click();
  await expect(notes.locator('p')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  expect(errors).toEqual([]);
});
