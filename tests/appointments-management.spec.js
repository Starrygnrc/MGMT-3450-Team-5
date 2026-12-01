import { test, expect } from '@playwright/test';
import { createAppointmentId } from '../src/appointments-model.js';

test.use({ timezoneId: 'America/Los_Angeles', locale: 'en-US' });
const today = '2030-05-01';
const tomorrow = '2030-05-02';
const later = '2030-05-03';
const key = 'saltglow-appointments-v2';
const card = (page, guest) => page.locator('.appointment-card').filter({ has: page.getByRole('heading', { name: guest, exact: true }) });
const count = page => page.getByRole('article', { name: 'Appointments requiring preparation', exact: true }).locator('strong');
async function open(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
}
async function selectDate(page, date) { await page.getByLabel('Selected date', { exact: true }).fill(date); }
async function fillForm(page, values = {}) {
  const form = page.getByRole('dialog');
  for (const [name, value] of Object.entries({ 'Guest name (required)': 'Fictional Taylor', 'Time (required)': '12:15', ...values })) {
    const field = form.getByLabel(name, { exact: true });
    if (await field.evaluate(el => el.tagName === 'SELECT')) await field.selectOption(value);
    else await field.fill(value);
  }
  await form.getByLabel('Service (required)', { exact: true }).selectOption(values['Service (required)'] || 'Salt Cave Session');
  return form;
}
async function add(page, values = {}) {
  await page.getByRole('button', { name: 'Add appointment', exact: true }).click();
  const form = await fillForm(page, values);
  await form.getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2030-05-01T19:00:00Z')); });

test('date navigation updates schedules, summaries, headings, filters, and local dates', async ({ page }) => {
  await open(page);
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue(today);
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await page.getByLabel('Visit type', { exact: true }).selectOption('first');
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue(tomorrow);
  await expect(page.locator('.appointment-day')).toContainText('May 2, 2030');
  await expect(page.locator('.appointment-stats strong')).toHaveText(['0', '0', '0', '0']);
  await expect(page.getByLabel('Visit type', { exact: true })).toHaveValue('all');
  await expect(page.locator('.appointment-empty')).toContainText('No appointments for this date');
  await expect(page.locator('h1')).toHaveText('Appointments');
  await page.getByRole('button', { name: 'Previous day', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await page.getByRole('button', { name: 'Previous day', exact: true }).click();
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue('2030-04-30');
  await expect(page.locator('.appointment-card')).toHaveCount(0);
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Today’s Appointments');
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await selectDate(page, '2032-02-28');
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue('2032-02-29');
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue('2032-03-01');
});

test('add complete fictional appointments, sort them, and retain schedules across dates and refresh', async ({ page }) => {
  await open(page);
  await selectDate(page, tomorrow);
  await add(page, { 'Guest name (required)': 'Fictional Afternoon', 'Time (required)': '14:30', 'Service (required)': 'Private Shopping Experience',
    'Guest visit type (required)': 'first', 'Standing reservation (optional)': 'Every week',
    'Preference summary (optional)': 'Prefers blue scarves.', 'Complete notes (optional)': 'Pull two blue scarf options before arrival.', 'Preparation required (required)': 'Yes' });
  await add(page, { 'Guest name (required)': 'Fictional Morning', 'Time (required)': '08:45' });
  await expect(page.locator('.appointment-information h3')).toHaveText(['Fictional Morning', 'Fictional Afternoon']);
  await expect(page.locator('.appointment-time time')).toHaveText(['8:45 AM', '2:30 PM']);
  await expect(page.locator('.appointment-stats strong')).toHaveText(['2', '1', '1', '1']);
  await page.getByLabel('Status for Fictional Afternoon', { exact: true }).selectOption('Checked in');
  await page.getByRole('checkbox', { name: 'Preparation completed for Fictional Afternoon', exact: true }).check();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(card(page, 'Fictional Afternoon').locator('.appointment-prepared')).toHaveText('Prepared');
  await page.reload();
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue(today);
  await selectDate(page, tomorrow);
  await expect(page.locator('.appointment-card')).toHaveCount(2);
  await expect(page.getByLabel('Status for Fictional Afternoon', { exact: true })).toHaveValue('Checked in');
  await expect(page.getByRole('checkbox', { name: 'Preparation completed for Fictional Afternoon', exact: true })).toBeChecked();
  await card(page, 'Fictional Afternoon').locator('summary').click();
  await expect(card(page, 'Fictional Afternoon').locator('.appointment-notes p')).toHaveText('Pull two blue scarf options before arrival.');
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  expect(Object.keys(saved).sort()).toEqual(['dates', 'version']);
  expect(saved.version).toBe(2);
  expect(saved.dates[today]).toHaveLength(6);
  expect(saved.dates[tomorrow]).toHaveLength(2);
  expect(Object.keys(saved.dates[tomorrow][0]).sort()).toEqual(['date','firstVisit','guest','id','notes','preparationNeeded','prepared','service','standing','status','summary','time'].sort());
});

test('editing fields reorders and filters the schedule and can move a prepared visit to another date', async ({ page }) => {
  await open(page);
  await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).check();
  await page.getByRole('button', { name: 'Edit Jules Rowan', exact: true }).click();
  const form = await fillForm(page, { 'Guest name (required)': 'Fictional Jules Updated', 'Time (required)': '08:00',
    'Service (required)': 'Private Shopping Experience', 'Guest visit type (required)': 'first',
    'Standing reservation (optional)': 'Every month', 'Preference summary (optional)': 'Prefers soft earth tones.', 'Complete notes (optional)': 'Set out earth-tone scarves.' });
  await form.getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(page.locator('.appointment-information h3').first()).toHaveText('Fictional Jules Updated');
  await expect(card(page, 'Fictional Jules Updated').locator('.appointment-prepared')).toHaveText('Prepared');
  await expect(page.locator('.appointment-stats strong')).toHaveText(['6', '3', '3', '1']);
  await page.getByLabel('Visit type', { exact: true }).selectOption('first');
  await expect(card(page, 'Fictional Jules Updated')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Fictional Jules Updated', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Date (required)', { exact: true }).fill(tomorrow);
  await page.getByRole('dialog').getByLabel('Status (required)', { exact: true }).selectOption('Completed');
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue(tomorrow);
  await expect(page.locator('.appointment-card')).toHaveCount(1);
  await expect(card(page, 'Fictional Jules Updated').locator('.appointment-preparation-closed')).toHaveText('Preparation closed');
  await page.getByLabel('Status for Fictional Jules Updated', { exact: true }).selectOption('Confirmed');
  await expect(page.getByRole('checkbox', { name: 'Preparation completed for Fictional Jules Updated', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(5);
  await expect(card(page, 'Fictional Jules Updated')).toHaveCount(0);
});

test('changing preparation required clears progress only when the requirement is removed', async ({ page }) => {
  await open(page);
  await page.getByRole('checkbox', { name: 'Preparation completed for Avery Linden', exact: true }).check();
  await page.getByRole('button', { name: 'Edit Avery Linden', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Preparation required (required)', { exact: true }).selectOption('No');
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(card(page, 'Avery Linden').getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Avery Linden', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Preparation required (required)', { exact: true }).selectOption('Yes');
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Preparation completed for Avery Linden', exact: true })).not.toBeChecked();
  await expect(count(page)).toHaveText('2');
});

test('remove asks for confirmation and affects only the chosen appointment and date', async ({ page }) => {
  await open(page);
  await selectDate(page, tomorrow);
  await add(page, { 'Guest name (required)': 'Fictional Keep' });
  await add(page, { 'Guest name (required)': 'Fictional Remove' });
  page.once('dialog', async dialog => { expect(dialog.message()).toContain('Only this appointment'); await dialog.dismiss(); });
  await page.getByRole('button', { name: 'Remove Fictional Remove', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(2);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Remove Fictional Remove', exact: true }).click();
  await expect(page.locator('.appointment-information h3')).toHaveText(['Fictional Keep']);
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await open(page);
  await selectDate(page, tomorrow);
  await expect(page.locator('.appointment-information h3')).toHaveText(['Fictional Keep']);
});

test('required-field validation is accessible and malicious-looking text is displayed literally', async ({ page }) => {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await open(page);
  await page.getByRole('button', { name: 'Add appointment', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add appointment', exact: true });
  await expect(form).toContainText('Only enter fictional demonstration information');
  await form.getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(form.getByRole('alert')).toContainText('correct the highlighted fields');
  await expect(form.getByLabel('Guest name (required)', { exact: true })).toBeFocused();
  await expect(form.getByLabel('Guest name (required)', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(form).toContainText('Choose a valid appointment time');
  await expect(form).toContainText('Choose one of the three services');
  await form.getByLabel('Guest name (required)', { exact: true }).fill('   ');
  await form.getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(form.getByLabel('Guest name (required)', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  const guest = '<img src=x onerror="window.injectionRan=true">';
  const notes = '</textarea><script>window.injectionRan=true</script> & fictional notes';
  await fillForm(page, { 'Guest name (required)': guest, 'Complete notes (optional)': notes, 'Preference summary (optional)': '<b>Fictional style</b>' });
  await form.getByRole('button', { name: 'Save appointment', exact: true }).click();
  const added = card(page, guest);
  await expect(added.locator('h3')).toHaveText(guest);
  await expect(added.locator('img, script, b')).toHaveCount(0);
  await added.locator('summary').click();
  await expect(added.locator('.appointment-notes p')).toHaveText(notes);
  await added.getByRole('button', { name: `Edit ${guest}`, exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Complete notes (optional)', { exact: true })).toHaveValue(notes);
  expect(await page.evaluate(() => window.injectionRan)).toBeUndefined();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('reset is date-specific and all appointment operations preserve existing CRM storage', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add customer', exact: true }).click();
  await page.getByLabel('Full name').fill('Fictional Phase One Contact');
  await page.getByLabel('Customer preference', { exact: true }).fill('Accessories');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const original = await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'));
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await selectDate(page, tomorrow); await add(page, { 'Guest name (required)': 'Fictional Tomorrow' });
  await selectDate(page, later); await add(page, { 'Guest name (required)': 'Fictional Later' });
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Remove Morgan Vale', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(5);
  await add(page, { 'Guest name (required)': 'Fictional Extra' });
  await page.getByLabel('Status for Avery Linden', { exact: true }).selectOption('Cancelled');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await expect(card(page, 'Fictional Extra')).toHaveCount(0);
  await expect(count(page)).toHaveText('2');
  await selectDate(page, tomorrow);
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(1);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(0);
  await selectDate(page, later);
  await expect(page.locator('.appointment-information h3')).toHaveText(['Fictional Later']);
  await page.reload(); await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await selectDate(page, tomorrow); await expect(page.locator('.appointment-card')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('saltglow-studio-v1'))).toBe(original);
});

test('valid dated v1 progress migrates once without deleting or overwriting the legacy key', async ({ page }) => {
  await page.goto('/');
  const legacy = { date: today, progress: { 'demo-shopping-jules': { status: 'Checked in', prepared: true } } };
  await page.evaluate(legacy => localStorage.setItem('saltglow-appointments-v1', JSON.stringify(legacy)), legacy);
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByLabel('Status for Jules Rowan', { exact: true })).toHaveValue('Checked in');
  await expect(page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true })).toBeChecked();
  await expect(count(page)).toHaveText('1');
  await expect(page.locator('.appointment-feedback')).toContainText('migrated');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Remove Jules Rowan', exact: true }).click();
  await open(page);
  await expect(card(page, 'Jules Rowan')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('saltglow-appointments-v1')))).toEqual(legacy);
});

test('invalid v2 records fail safely while valid records survive', async ({ page }) => {
  await open(page);
  await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    saved.dates['2030-05-01'].push({ id: 'bad', guest: '<script>bad</script>' });
    saved.dates['not-a-date'] = [];
    localStorage.setItem(key, JSON.stringify(saved));
  }, key);
  await open(page);
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await expect(page.locator('.appointment-feedback')).toContainText('invalid');
  await page.getByLabel('Status for Morgan Vale', { exact: true }).selectOption('Completed');
  await open(page);
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await expect(page.getByLabel('Status for Morgan Vale', { exact: true })).toHaveValue('Completed');
});

test('unsupported saved data is not automatically overwritten at midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-05-02T06:59:50Z') });
  await page.goto('/');
  const unsupported = JSON.stringify({ version: 99, dates: {} });
  await page.evaluate(({ key, unsupported }) => localStorage.setItem(key, unsupported), { key, unsupported });
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.locator('.appointment-feedback')).toContainText('could not be read');
  await expect(page.locator('.appointment-card')).toHaveCount(6);
  await page.clock.fastForward(11_000);
  await expect(page.getByLabel('Selected date', { exact: true })).toHaveValue(tomorrow);
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(unsupported);
  await page.getByLabel('Status for Morgan Vale', { exact: true }).selectOption('Completed');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).version, key)).toBe(2);
  await expect(page.getByLabel('Status for Morgan Vale', { exact: true })).toHaveValue('Completed');
});

test('mobile form supports keyboard dismissal, validation, adding, and editing without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await open(page);
  await page.getByRole('button', { name: 'Add appointment', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Guest name (required)', { exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Add appointment', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await page.getByRole('button', { name: 'Add appointment', exact: true }).click();
  const form = await fillForm(page, { 'Guest name (required)': 'Fictional Mobile', 'Preparation required (required)': 'Yes', 'Complete notes (optional)': 'Set out fictional accessories.' });
  expect(await form.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await form.getByRole('button', { name: 'Save appointment', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Fictional Mobile', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Time (required)', { exact: true }).fill('15:20');
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(card(page, 'Fictional Mobile').locator('time')).toHaveText('3:20 PM');
  await page.getByRole('checkbox', { name: 'Preparation completed for Fictional Mobile', exact: true }).check();
  await expect(count(page)).toHaveText('0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

const savedSchedules = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
function assertGlobalIds(saved) {
  const records = Object.values(saved.dates).flat();
  expect(new Set(records.map(a => a.id)).size).toBe(records.length);
  for (const a of records) expect(a.id).toMatch(/^[a-zA-Z0-9_-]{1,100}$/);
  return records;
}

test('moving Jules then repeatedly resetting today never reuses the moved ID or changes other dates', async ({ page }) => {
  await open(page);
  const original = await savedSchedules(page);
  const movedId = original.dates[today].find(a => a.guest === 'Jules Rowan').id;
  await page.getByRole('button', { name: 'Edit Jules Rowan', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Date (required)', { exact: true }).fill(tomorrow);
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  const moved = await savedSchedules(page);
  expect(moved.dates[tomorrow][0].id).toBe(movedId);
  await add(page, { 'Guest name (required)': 'Fictional Tomorrow Keeper' });
  await selectDate(page, later);
  await add(page, { 'Guest name (required)': 'Fictional Later Keeper' });
  const preserved = await savedSchedules(page);
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  for (let attempt = 0; attempt < 3; attempt++) {
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
    const saved = await savedSchedules(page);
    assertGlobalIds(saved);
    expect(saved.dates[today]).toHaveLength(6);
    expect(saved.dates[today].find(a => a.guest === 'Jules Rowan').id).not.toBe(movedId);
    expect(saved.dates[tomorrow]).toEqual(preserved.dates[tomorrow]);
    expect(saved.dates[later]).toEqual(preserved.dates[later]);
    await open(page);
    expect(await savedSchedules(page)).toEqual(saved);
  }
});

test('custom appointments remain globally unique with a repeating UUID source through edits, moves, removal, and refresh', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => '00000000-0000-4000-8000-000000000000' }));
  await open(page);
  await add(page, { 'Guest name (required)': 'Fictional Custom One' });
  const first = await savedSchedules(page);
  assertGlobalIds(first);
  const id = first.dates[today].find(a => a.guest === 'Fictional Custom One').id;
  await page.getByRole('button', { name: 'Edit Fictional Custom One', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Date (required)', { exact: true }).fill(tomorrow);
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await add(page, { 'Guest name (required)': 'Fictional Custom Two' });
  const moved = await savedSchedules(page);
  assertGlobalIds(moved);
  expect(moved.dates[tomorrow].find(a => a.guest === 'Fictional Custom One').id).toBe(id);
  expect(moved.dates[today]).toEqual(first.dates[today].filter(a => a.id !== id));
  await open(page);
  expect(await savedSchedules(page)).toEqual(moved);
  await selectDate(page, tomorrow);
  await add(page, { 'Guest name (required)': 'Fictional Custom Three' });
  const refreshed = await savedSchedules(page);
  assertGlobalIds(refreshed);
  expect(refreshed.dates[tomorrow].slice(0, 2)).toEqual(moved.dates[tomorrow]);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Remove Fictional Custom One', exact: true }).click();
  const removed = await savedSchedules(page);
  assertGlobalIds(removed);
  expect(removed.dates[tomorrow]).toEqual(refreshed.dates[tomorrow].filter(a => a.id !== id));
  await open(page);
  expect(await savedSchedules(page)).toEqual(removed);
});

test('duplicate saved IDs are repaired across and within dates without losing records and stay stable after refresh', async ({ page }) => {
  await open(page);
  const fixture = await savedSchedules(page);
  const canonical = fixture.dates[today][0];
  fixture.dates[tomorrow] = [
    { ...canonical, date: tomorrow, guest: 'Fictional Duplicate One', notes: 'Preserve these complete notes.' },
    { ...canonical, date: tomorrow, guest: 'Fictional Duplicate Two', prepared: false },
    { ...canonical, date: tomorrow, id: 'preserve-unique-future-id', guest: 'Fictional Unique Future' },
    { id: 'invalid-record-retained', extra: 'Unrelated unreadable data must remain untouched during ID repair.' },
  ];
  fixture.dates[later] = [{ ...canonical, date: later, id: 'preserve-unrelated-date-id', guest: 'Fictional Unrelated Date' }];
  await page.evaluate(({ key, fixture }) => localStorage.setItem(key, JSON.stringify(fixture)), { key, fixture });
  await open(page);
  const repaired = await savedSchedules(page);
  expect(repaired.dates[today]).toEqual(fixture.dates[today]);
  expect(repaired.dates[later]).toEqual(fixture.dates[later]);
  expect(repaired.dates[tomorrow]).toHaveLength(4);
  for (let index = 0; index < 2; index++) {
    const { id, ...details } = repaired.dates[tomorrow][index];
    const { id: oldId, ...oldDetails } = fixture.dates[tomorrow][index];
    expect(id).not.toBe(oldId);
    expect(details).toEqual(oldDetails);
  }
  expect(repaired.dates[tomorrow].slice(2)).toEqual(fixture.dates[tomorrow].slice(2));
  assertGlobalIds(repaired);
  await selectDate(page, tomorrow);
  await expect(page.locator('.appointment-card')).toHaveCount(3);
  for (let refresh = 0; refresh < 3; refresh++) {
    await open(page);
    expect(await savedSchedules(page)).toEqual(repaired);
  }
});

test('duplicate repair warns instead of losing appointments when saving is blocked', async ({ page }) => {
  await open(page);
  const fixture = await savedSchedules(page);
  fixture.dates[tomorrow] = [{ ...fixture.dates[today][0], date: tomorrow, guest: 'Fictional Unsaved Repair' }];
  await page.evaluate(({ key, fixture }) => localStorage.setItem(key, JSON.stringify(fixture)), { key, fixture });
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('Storage blocked', 'SecurityError'); }; });
  await open(page);
  await expect(page.locator('.appointment-feedback')).toContainText('Repairs could not be saved');
  expect(await savedSchedules(page)).toEqual(fixture);
  await selectDate(page, tomorrow);
  await expect(page.getByRole('heading', { name: 'Fictional Unsaved Repair', exact: true })).toBeVisible();
});

test('migration and today seeding have unique IDs across dates and never regenerate saved IDs', async ({ page }) => {
  await page.goto('/');
  const legacy = { date: '2030-04-30', progress: { 'demo-shopping-jules': { status: 'Checked in', prepared: true } } };
  await page.evaluate(legacy => localStorage.setItem('saltglow-appointments-v1', JSON.stringify(legacy)), legacy);
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  const migrated = await savedSchedules(page);
  expect(assertGlobalIds(migrated)).toHaveLength(12);
  expect(migrated.dates['2030-04-30'].find(a => a.guest === 'Jules Rowan')).toMatchObject({ status: 'Checked in', prepared: true });
  for (let refresh = 0; refresh < 3; refresh++) {
    await open(page);
    expect(await savedSchedules(page)).toEqual(migrated);
  }
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('saltglow-appointments-v1')))).toEqual(legacy);
});

test('ID generator has checked fallbacks for missing, failing, and repeating crypto sources', () => {
  const providers = [
    { randomUUID: () => '00000000-0000-4000-8000-000000000000' },
    { randomUUID: () => { throw new Error('UUID unavailable'); }, getRandomValues: bytes => bytes.fill(0) },
    { getRandomValues: () => { throw new Error('Random bytes unavailable'); } },
    null,
  ];
  const occupied = new Set(['keep-existing-id', 'appt-00000000-0000-4000-8000-000000000000']);
  const generated = [];
  for (const provider of providers) {
    for (let index = 0; index < 50; index++) {
      const before = new Set(occupied);
      const id = createAppointmentId(occupied, provider);
      expect(before.has(id)).toBe(false);
      expect(occupied.has(id)).toBe(true);
      expect(id).toMatch(/^[a-zA-Z0-9_-]{1,100}$/);
      generated.push(id);
    }
  }
  expect(new Set(generated).size).toBe(200);
  expect(occupied.has('keep-existing-id')).toBe(true);
});

test('browser without crypto can add, move, reset, and refresh without duplicate IDs', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined }));
  await open(page);
  await add(page, { 'Guest name (required)': 'Fictional Fallback Guest' });
  const first = await savedSchedules(page);
  assertGlobalIds(first);
  const id = first.dates[today].find(a => a.guest === 'Fictional Fallback Guest').id;
  await page.getByRole('button', { name: 'Edit Fictional Fallback Guest', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Date (required)', { exact: true }).fill(tomorrow);
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  const moved = await savedSchedules(page);
  expect(moved.dates[tomorrow][0].id).toBe(id);
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  const reset = await savedSchedules(page);
  assertGlobalIds(reset);
  expect(reset.dates[tomorrow]).toEqual(moved.dates[tomorrow]);
  await open(page);
  expect(await savedSchedules(page)).toEqual(reset);
  await add(page, { 'Guest name (required)': 'Fictional Fallback After Refresh' });
  assertGlobalIds(await savedSchedules(page));
});
