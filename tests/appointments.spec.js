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
  expect(await page.locator('[data-appointment-status]').evaluateAll(selects => selects.map(select => select.value))).toEqual([
    'Checked in', 'Confirmed', 'Confirmed', 'Confirmed', 'Awaiting confirmation', 'Confirmed',
  ]);
  await expect(page.locator('.appointment-disclaimer')).toContainText('not connected to the public website');
});

const appointmentsKey = 'saltglow-appointments-v2';
const legacyKey = 'saltglow-appointments-v1';
const preparationCount = page => page.getByRole('article', { name: 'Appointments requiring preparation', exact: true }).locator('strong');
const guestCard = (page, guest) => page.locator('.appointment-card').filter({ has: page.getByRole('heading', { name: guest, exact: true }) });

test.describe('appointment progress belongs to the local calendar day', () => {
  test.use({ timezoneId: 'America/Los_Angeles', locale: 'en-US' });

  test('previous-day progress resets while same-local-day refreshes preserve new progress', async ({ page }) => {
    // UTC is May 2; the browser's local day is still May 1.
    await page.clock.setFixedTime(new Date('2030-05-02T02:30:00Z'));
    await page.goto('/');
    await page.getByRole('button', { name: 'Add customer', exact: true }).click();
    await page.getByLabel('Full name').fill('Fictional Daily Test');
    await page.getByLabel('Customer preference', { exact: true }).fill('Accessories');
    await page.getByRole('button', { name: 'Save changes' }).click();
    const originalCRM = await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'));
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify({
      date: '2030-04-30', progress: {
        'demo-shopping-jules': { status: 'Completed', prepared: true },
        'demo-shopping-avery': { status: 'Cancelled', prepared: true },
      },
    })), legacyKey);
    await page.getByRole('button', { name: 'Appointments', exact: true }).click();
    await expect(preparationCount(page)).toHaveText('2');
    await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Confirmed');
    await expect(page.getByLabel('Status for Avery Linden', { exact: true })).toHaveValue('Confirmed');
    await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).not.toBeChecked();
    await page.getByLabel('Status for Jules Rowan', { exact: true }).selectOption('Checked in');
    await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).check();
    const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), appointmentsKey);
    expect(stored.version).toBe(2);
    expect(stored.dates['2030-05-01'].find(a => a.guest === 'Avery Linden')).toMatchObject({ status: 'Confirmed', prepared: false });
    await page.reload();
    await page.getByRole('button', { name: 'Appointments', exact: true }).click();
    await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Checked in');
    await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).toBeChecked();
    await expect(preparationCount(page)).toHaveText('1');
    await page.clock.setFixedTime(new Date('2030-05-02T07:30:00Z'));
    await page.reload();
    await page.getByRole('button', { name: 'Appointments', exact: true }).click();
    await expect(preparationCount(page)).toHaveText('2');
    await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Confirmed');
    await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).not.toBeChecked();
    expect(await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'))).toBe(originalCRM);
  });

  test('undated and future-dated records are not applied to today', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2030-05-02T02:30:00Z'));
    await page.goto('/');
    const progress = { 'demo-shopping-jules': { status: 'Completed', prepared: true } };
    for (const saved of [progress, { date: '2030-05-02', progress }]) {
      await page.evaluate(({ key, saved, currentKey }) => { localStorage.removeItem(currentKey); localStorage.setItem(key, JSON.stringify(saved)); }, { key: legacyKey, saved, currentKey: appointmentsKey });
      await openAppointments(page);
      await expect(preparationCount(page)).toHaveText('2');
      await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Confirmed');
      await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).not.toBeChecked();
    }
  });

  test('an open screen rolls over at local midnight before saving new-day work', async ({ page }) => {
    await page.clock.install({ time: new Date('2030-05-02T06:59:50Z') });
    await openAppointments(page);
    await page.getByLabel('Status for Avery Linden', { exact: true }).selectOption('Completed');
    await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).check();
    await expect(preparationCount(page)).toHaveText('0');
    await page.clock.fastForward(11_000);
    await expect(page.locator('.appointment-day')).toContainText('May 2, 2030');
    await expect(preparationCount(page)).toHaveText('2');
    await expect(page.getByLabel('Status for Avery Linden', { exact: true })).toHaveValue('Confirmed');
    await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).not.toBeChecked();
    await page.getByLabel('Status for Robin Ashford', { exact: true }).selectOption('Cancelled');
    const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), appointmentsKey);
    expect(stored.version).toBe(2);
    expect(stored.dates['2030-05-02'].find(a => a.guest === 'Avery Linden')).toMatchObject({ status: 'Confirmed', prepared: false });
    expect(stored.dates['2030-05-02'].find(a => a.guest === 'Jules Rowan')).toMatchObject({ status: 'Confirmed', prepared: false });
    expect(stored.dates['2030-05-01'].find(a => a.guest === 'Jules Rowan').prepared).toBe(true);
    await page.reload();
    await page.getByRole('button', { name: 'Appointments', exact: true }).click();
    await expect(preparationCount(page)).toHaveText('2');
    await expect(page.getByLabel('Status for Robin Ashford', { exact: true })).toHaveValue('Cancelled');
  });
});

for (const [closedStatus, guest] of [['Cancelled', 'Avery Linden'], ['Completed', 'Jules Rowan']]) {
  test(`${closedStatus} closes preparation and restores its previous state when reactivated`, async ({ page }) => {
    await openAppointments(page);
    const card = guestCard(page, guest);
    const status = page.getByLabel(`Status for ${guest}`, { exact: true });
    const checkbox = page.getByRole('checkbox', { name: `Preparation completed for ${guest}`, exact: true });
    for (const activeStatus of ['Awaiting confirmation', 'Confirmed', 'Checked in']) {
      await status.selectOption(closedStatus);
      await expect(preparationCount(page)).toHaveText('1');
      await expect(card.locator('.appointment-preparation-closed')).toHaveText('Preparation closed');
      await expect(card.locator('.appointment-preparation')).toHaveCount(0);
      await expect(checkbox).toHaveCount(0);
      await page.getByLabel('Visit type', { exact: true }).selectOption('preparation');
      await expect(card).toHaveCount(0);
      await expect(page.locator('.appointment-card')).toHaveCount(1);
      await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
      await status.selectOption(activeStatus);
      await expect(checkbox).not.toBeChecked();
      await expect(card.locator('.appointment-preparation')).toHaveText('Preparation needed');
      await expect(preparationCount(page)).toHaveText('2');
    }
    await checkbox.check();
    await expect(preparationCount(page)).toHaveText('1');
    await status.selectOption(closedStatus);
    await page.reload();
    await page.getByRole('button', { name: 'Appointments', exact: true }).click();
    await expect(status).toHaveValue(closedStatus);
    await expect(card.locator('.appointment-preparation-closed')).toHaveText('Preparation closed');
    await expect(card.locator('.appointment-prepared, .appointment-preparation')).toHaveCount(0);
    await expect(checkbox).toHaveCount(0);
    await expect(preparationCount(page)).toHaveText('1');
    for (const activeStatus of ['Awaiting confirmation', 'Confirmed', 'Checked in']) {
      await status.selectOption(activeStatus);
      await expect(checkbox).toBeChecked();
      await expect(card.locator('.appointment-prepared')).toHaveText('Prepared');
      await expect(preparationCount(page)).toHaveText('1');
    }
    await checkbox.uncheck();
    await expect(preparationCount(page)).toHaveText('2');
  });
}

test('all status choices save automatically and survive navigation and refresh', async ({ page }) => {
  await openAppointments(page);
  const status = page.getByLabel('Status for Robin Ashford', { exact: true });
  await expect(status.locator('option')).toHaveText(['Awaiting confirmation', 'Confirmed', 'Checked in', 'Completed', 'Cancelled']);
  for (const choice of ['Confirmed', 'Checked in', 'Completed', 'Cancelled', 'Awaiting confirmation']) {
    await status.selectOption(choice);
    await expect(status).toHaveValue(choice);
    await page.reload();
    await page.getByRole('button', { name: 'Appointments', exact: true }).click();
    await expect(status).toHaveValue(choice);
  }
  await status.selectOption('Completed');
  await page.getByRole('button', { name: 'Customers', exact: true }).click();
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(status).toHaveValue('Completed');
  await expect(preparationCount(page)).toHaveText('2');
  await expect(page.locator('.appointment-feedback')).toContainText('automatically');
});

test('only shopping guests have preparation controls and progress persists on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await openAppointments(page);
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await expect(guestCard(page, 'Robin Ashford').getByRole('checkbox')).toHaveCount(0);
  await expect(preparationCount(page)).toHaveText('2');
  const jules = guestCard(page, 'Jules Rowan');
  await jules.locator('summary').click();
  await page.getByLabel('Status for Jules Rowan', { exact: true }).selectOption('Checked in');
  await expect(preparationCount(page)).toHaveText('2');
  await expect(jules.locator('.appointment-notes p')).toBeVisible();
  const completed = page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true });
  await completed.focus();
  await page.keyboard.press('Space');
  await expect(completed).toBeChecked();
  await expect(completed).toBeFocused();
  await expect(jules.locator('.appointment-prepared')).toHaveText('Prepared');
  await expect(jules.locator('.appointment-preparation')).toHaveCount(0);
  await expect(jules.locator('.appointment-notes p')).toBeVisible();
  await expect(preparationCount(page)).toHaveText('1');
  await page.reload();
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(completed).toBeChecked();
  await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Checked in');
  await expect(preparationCount(page)).toHaveText('1');
  await page.getByRole('checkbox', { name: 'Preparation completed for Avery Linden', exact: true }).check();
  await expect(preparationCount(page)).toHaveText('0');
  await expect(page.locator('.appointment-prepared')).toHaveCount(2);
  await completed.uncheck();
  await expect(jules.locator('.appointment-preparation')).toHaveText('Preparation needed');
  await expect(preparationCount(page)).toHaveText('1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('preparation filter shows only outstanding work and retains filters after updates', async ({ page }) => {
  await openAppointments(page);
  await page.getByLabel('Service', { exact: true }).selectOption('Private Shopping Experience');
  await page.getByLabel('Visit type', { exact: true }).selectOption('preparation');
  // Completing preparation removes the row from this filter immediately.
  // Use the keyboard action instead of check(), which waits for that removed input.
  await page.getByRole('checkbox', { name: 'Preparation completed for Avery Linden', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.appointment-information h3')).toHaveText(['Jules Rowan']);
  await expect(preparationCount(page)).toHaveText('1');
  await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.appointment-card')).toHaveCount(0);
  await expect(page.locator('.appointment-empty')).toBeVisible();
  await expect(page.getByLabel('Visit type', { exact: true })).toBeFocused();
  await expect(page.getByLabel('Service', { exact: true })).toHaveValue('Private Shopping Experience');
  await expect(page.getByLabel('Visit type', { exact: true })).toHaveValue('preparation');
  await expect(preparationCount(page)).toHaveText('0');
  await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await expect(page.locator('.appointment-prepared')).toHaveCount(2);
});

test('demo reset requires confirmation and protects all existing workspace data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add customer', exact: true }).click();
  await page.getByLabel('Full name').fill('Fictional Reset Test');
  await page.getByLabel('Customer preference', { exact: true }).fill('Accessories');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.evaluate(() => localStorage.setItem('unrelated-demo-key', 'preserve this value'));
  const originalCRM = await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'));
  const originalData = JSON.parse(originalCRM);
  expect(originalData.contacts.length).toBeGreaterThan(0);
  expect(originalData.campaigns.length).toBeGreaterThan(0);
  expect(originalData.tasks.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Preparation completed for Avery Linden', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).check();
  await page.getByLabel('Status for Avery Linden', { exact: true }).selectOption('Completed');
  await page.getByLabel('Status for Robin Ashford', { exact: true }).selectOption('Cancelled');
  expect(await page.evaluate(key => localStorage.getItem(key), appointmentsKey)).not.toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'))).toBe(originalCRM);
  await page.getByLabel('Service', { exact: true }).selectOption('Private Shopping Experience');
  page.once('dialog', async dialog => {
    expect(dialog.type()).toBe('confirm');
    expect(dialog.message()).toContain('Customer, campaign, and follow-up information will stay unchanged');
    await dialog.dismiss();
  });
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(page.getByLabel('Status for Avery Linden', { exact: true })).toHaveValue('Completed');
  await expect(preparationCount(page)).toHaveText('0');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(preparationCount(page)).toHaveText('2');
  await expect(page.getByLabel('Status for Avery Linden', { exact: true })).toHaveValue('Confirmed');
  await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).not.toBeChecked();
  await expect(page.getByLabel('Service', { exact: true })).toHaveValue('Private Shopping Experience');
  expect(await page.evaluate(key => Object.values(JSON.parse(localStorage.getItem(key)).dates).some(records => records.length === 6 && records.every(a => !a.prepared)), appointmentsKey)).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(preparationCount(page)).toHaveText('2');
  await expect(page.getByLabel('Status for Robin Ashford', { exact: true })).toHaveValue('Awaiting confirmation');
  await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).check();
  expect(await page.evaluate(key => localStorage.getItem(key), appointmentsKey)).not.toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'))).toBe(originalCRM);
  expect(await page.evaluate(() => localStorage.getItem('unrelated-demo-key'))).toBe('preserve this value');
});

test('invalid stored appointment data falls back safely without changing customer storage', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.evaluate(key => localStorage.setItem(key, '{invalid JSON'), appointmentsKey);
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(preparationCount(page)).toHaveText('2');
  await expect(page.locator('.appointment-feedback')).toContainText('could not be read');
  await page.evaluate(({ key, currentKey }) => {
    localStorage.removeItem(currentKey);
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    localStorage.setItem(key, JSON.stringify({ date, progress: {
      'demo-shopping-jules': { status: 'Not a real status', prepared: 'true' },
      'demo-salt-robin': { status: 'Completed', prepared: true },
    } }));
  }, { key: legacyKey, currentKey: appointmentsKey });
  await page.reload();
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Confirmed');
  await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).not.toBeChecked();
  await expect(page.getByLabel('Status for Robin Ashford', { exact: true })).toHaveValue('Completed');
  await expect(guestCard(page, 'Robin Ashford').getByRole('checkbox')).toHaveCount(0);
  await expect(preparationCount(page)).toHaveText('2');
  expect(await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'))).toBeNull();
  expect(errors).toEqual([]);
});

test('unavailable browser storage reports failed saves and resets without crashing', async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      Storage.prototype[method] = () => { throw new DOMException('Storage blocked', 'SecurityError'); };
    }
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openAppointments(page);
  await expect(page.locator('.appointment-feedback')).toContainText('could not be read');
  await page.getByLabel('Status for Avery Linden', { exact: true }).selectOption('Checked in');
  await page.getByRole('checkbox', { name: 'Preparation completed for Avery Linden', exact: true }).check();
  await expect(preparationCount(page)).toHaveText('1');
  await expect(page.locator('.appointment-feedback')).toContainText('storage is unavailable');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(preparationCount(page)).toHaveText('2');
  await expect(page.getByLabel('Status for Avery Linden', { exact: true })).toHaveValue('Confirmed');
  await expect(page.locator('.appointment-feedback')).toContainText('storage is unavailable');
  expect(errors).toEqual([]);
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
