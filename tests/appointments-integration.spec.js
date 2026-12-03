import { test, expect } from '@playwright/test';
import { createAppointmentStudioBridge } from '../src/appointments-studio.js';

const appointmentsKey = 'saltglow-appointments-v2';
const studioKey = 'saltglow-studio-v1';
const today = '2030-05-01';
const tomorrow = '2030-05-02';
const firstName = 'Fictional Linked Guest';
const secondName = 'Fictional Other Guest';
const readStudio = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), studioKey);
const readAppointments = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), appointmentsKey);
const card = (page, name) => page.locator('.appointment-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
const linkedTask = (page, title) => page.locator('.task').filter({ has: page.getByText(title, { exact: true }) });

function studioFixture() {
  return {
    contacts: [
      { id: 'fictional-customer-one', name: firstName, email: 'linked@example.com', interest: 'Accessories', source: 'Website', stage: 'Customer', consent: false, notes: 'Fictional customer preferences.' },
      { id: 'fictional-customer-two', name: secondName, email: 'other@example.com', interest: 'Salt & light therapy', source: 'Instagram', stage: 'Interested', consent: true, notes: 'Fictional notes retained.' },
    ],
    campaigns: [{ id: 'existing-campaign', title: 'Existing teammate campaign', audience: 'All interests', channel: 'Instagram', status: 'Draft', date: '', caption: 'Fictional campaign content; preserve exactly.', art: 'brand' }],
    tasks: [{ id: 'existing-task', title: 'Existing teammate task', detail: 'Preserve this task.', done: false }],
    extraWorkspaceSetting: { preserve: true },
  };
}
async function open(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
}
async function link(page, guest = 'Jules Rowan', customerId = 'fictional-customer-one') {
  await page.getByRole('button', { name: `Edit ${guest}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit appointment', exact: true });
  await dialog.getByLabel('Customer link (optional)', { exact: true }).selectOption(customerId);
  await expect(dialog.getByLabel('Guest name (required)', { exact: true })).toHaveJSProperty('readOnly', true);
  await dialog.getByRole('button', { name: 'Save appointment', exact: true }).click();
}
async function createTask(page, title = 'Fictional linked follow-up', name = firstName) {
  await page.getByRole('button', { name: `Create follow-up for ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create appointment follow-up', exact: true });
  await dialog.getByLabel('Task title (required)', { exact: true }).fill(title);
  await dialog.getByLabel('Task details (optional)', { exact: true }).fill('Fictional preparation check; no message sent.');
  await dialog.getByRole('button', { name: 'Save follow-up', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test.use({ timezoneId: 'America/Los_Angeles', locale: 'en-US' });
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2030-05-01T19:00:00Z'));
  await page.goto('/');
  await page.evaluate(({ key, fixture }) => localStorage.setItem(key, JSON.stringify(fixture)), { key: studioKey, fixture: studioFixture() });
});

test('link and unlink existing customers without changing CRM records, notes, appointment IDs, or progress', async ({ page }) => {
  await open(page);
  const beforeStudio = await readStudio(page);
  const before = (await readAppointments(page)).dates[today].find(a => a.guest === 'Jules Rowan');
  await page.getByRole('checkbox', { name: 'Preparation completed for Jules Rowan', exact: true }).check();
  await link(page);
  const linked = (await readAppointments(page)).dates[today].find(a => a.id === before.id);
  expect(linked).toMatchObject({ customerId: 'fictional-customer-one', guest: firstName, prepared: true, notes: before.notes, summary: before.summary });
  expect(await readStudio(page)).toEqual(beforeStudio);
  await expect(card(page, firstName).locator('.appointment-customer')).toHaveText(`Linked customer: ${firstName}`);
  await open(page);
  await expect(card(page, firstName)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: `Preparation completed for ${firstName}`, exact: true })).toBeChecked();
  await page.getByRole('button', { name: `Edit ${firstName}`, exact: true }).click();
  const editor = page.getByRole('dialog');
  await expect(editor.getByLabel('Customer link (optional)', { exact: true })).toHaveValue('fictional-customer-one');
  await editor.getByLabel('Customer link (optional)', { exact: true }).selectOption('');
  await expect(editor.getByLabel('Guest name (required)', { exact: true })).toHaveJSProperty('readOnly', false);
  await editor.getByLabel('Guest name (required)', { exact: true }).fill('Fictional Unlinked Guest');
  await editor.getByRole('button', { name: 'Save appointment', exact: true }).click();
  const unlinked = (await readAppointments(page)).dates[today].find(a => a.id === before.id);
  expect(unlinked).not.toHaveProperty('customerId');
  await expect(page.getByRole('button', { name: 'Create follow-up for Fictional Unlinked Guest', exact: true })).toBeDisabled();
  expect(await readStudio(page)).toEqual(beforeStudio);
});

test('creating a linked task appends through existing Follow-ups while preserving all teammate data', async ({ page }) => {
  await open(page);
  const before = await readStudio(page);
  await link(page);
  const appointmentsBefore = await readAppointments(page);
  const appointment = appointmentsBefore.dates[today].find(a => a.customerId === 'fictional-customer-one');
  await createTask(page);
  const after = await readStudio(page);
  expect(after.contacts).toEqual(before.contacts);
  expect(after.campaigns).toEqual(before.campaigns);
  expect(after.extraWorkspaceSetting).toEqual(before.extraWorkspaceSetting);
  expect(after.tasks.slice(0, before.tasks.length)).toEqual(before.tasks);
  expect(after.tasks).toHaveLength(before.tasks.length + 1);
  expect(after.tasks.at(-1)).toMatchObject({ title: 'Fictional linked follow-up', done: false, source: 'appointments', customerId: 'fictional-customer-one', customerName: firstName,
    appointmentId: appointment.id, appointmentDate: today, appointmentTime: '16:00', appointmentService: 'Private Shopping Experience' });
  expect(await readAppointments(page)).toEqual(appointmentsBefore);
  await expect(page.getByRole('button', { name: 'Follow-ups 2', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: `Create follow-up for ${firstName}`, exact: true })).toBeDisabled();
  await card(page, firstName).getByRole('button', { name: 'View follow-ups', exact: true }).click();
  const task = linkedTask(page, 'Fictional linked follow-up');
  await expect(task.locator('.appointment-task-context')).toContainText(`Customer: ${firstName}`);
  await expect(task.locator('.appointment-task-context')).toContainText('2030-05-01 at 16:00 · Private Shopping Experience');
  await expect(page.getByText('Existing teammate task', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^Follow-ups/ }).click();
  await expect(linkedTask(page, 'Fictional linked follow-up').locator('.appointment-task-context')).toContainText(firstName);
  await page.getByRole('button', { name: `Open customer details for ${firstName}`, exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Customer details', exact: true }).getByLabel('Full name')).toHaveValue(firstName);
});

test('follow-up completion and deletion still work and allow another follow-up when needed', async ({ page }) => {
  await open(page); await link(page); await createTask(page);
  await card(page, firstName).getByRole('button', { name: 'View follow-ups', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Complete Fictional linked follow-up', exact: true }).check();
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByRole('button', { name: `Create follow-up for ${firstName}`, exact: true })).toBeEnabled();
  await createTask(page, 'Fictional second follow-up');
  const tasks = (await readStudio(page)).tasks.filter(t => t.source === 'appointments');
  expect(tasks).toHaveLength(2);
  expect(new Set(tasks.map(t => t.id)).size).toBe(2);
  expect(tasks.filter(t => !t.done)).toHaveLength(1);
  await card(page, firstName).getByRole('button', { name: 'View follow-ups', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete Fictional second follow-up', exact: true }).click();
  await expect(linkedTask(page, 'Fictional second follow-up')).toHaveCount(0);
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(page.getByRole('button', { name: `Create follow-up for ${firstName}`, exact: true })).toBeEnabled();
});

test('moving, unlinking, and resetting appointments never delete or silently reassign existing follow-up tasks', async ({ page }) => {
  await open(page); await link(page); await createTask(page);
  const original = await readStudio(page);
  await page.getByRole('button', { name: `Edit ${firstName}`, exact: true }).click();
  await page.getByRole('dialog').getByLabel('Date (required)', { exact: true }).fill(tomorrow);
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(page.getByRole('button', { name: `Create follow-up for ${firstName}`, exact: true })).toBeDisabled();
  expect(await readStudio(page)).toEqual(original);
  await page.getByRole('button', { name: `Edit ${firstName}`, exact: true }).click();
  await page.getByRole('dialog').getByLabel('Customer link (optional)', { exact: true }).selectOption('');
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(card(page, firstName).locator('.appointment-customer')).toHaveText('No linked customer');
  expect(await readStudio(page)).toEqual(original);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo appointments', exact: true }).click();
  await expect(page.locator('.appointment-card')).toHaveCount(0);
  expect(await readStudio(page)).toEqual(original);
  await page.getByRole('button', { name: /^Follow-ups/ }).click();
  await expect(linkedTask(page, 'Fictional linked follow-up').locator('.appointment-task-context')).toContainText('2030-05-01 at 16:00');
});

test('missing customers do not erase appointments and cannot create dangling tasks', async ({ page }) => {
  await open(page); await link(page); await createTask(page);
  const before = await readAppointments(page);
  await page.evaluate(key => { const saved = JSON.parse(localStorage.getItem(key)); saved.contacts = saved.contacts.filter(c => c.id !== 'fictional-customer-one'); localStorage.setItem(key, JSON.stringify(saved)); }, studioKey);
  await open(page);
  await expect(card(page, firstName).locator('.appointment-customer')).toContainText('unavailable');
  await expect(page.getByRole('button', { name: `Create follow-up for ${firstName}`, exact: true })).toBeDisabled();
  expect(await readAppointments(page)).toEqual(before);
  await page.getByRole('button', { name: /^Follow-ups/ }).click();
  await expect(linkedTask(page, 'Fictional linked follow-up').locator('.appointment-task-context')).toContainText('record unavailable');
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await page.getByRole('button', { name: `Edit ${firstName}`, exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('This customer is unavailable');
  await page.getByRole('dialog').getByLabel('Customer link (optional)', { exact: true }).selectOption('fictional-customer-two');
  await page.getByRole('dialog').getByRole('button', { name: 'Save appointment', exact: true }).click();
  await expect(card(page, secondName)).toBeVisible();
  await expect(page.getByRole('button', { name: `Create follow-up for ${secondName}`, exact: true })).toBeEnabled();
  await createTask(page, 'Fictional reassigned follow-up', secondName);
  const tasks = (await readStudio(page)).tasks.filter(t => t.source === 'appointments');
  expect(tasks.map(t => t.customerId)).toEqual(['fictional-customer-one', 'fictional-customer-two']);
});

test('customer IDs distinguish identical names and references survive renaming', async ({ page }) => {
  const fixture = studioFixture(); fixture.contacts[1].name = firstName;
  await page.evaluate(({ key, fixture }) => localStorage.setItem(key, JSON.stringify(fixture)), { key: studioKey, fixture });
  await open(page); await link(page, 'Jules Rowan', 'fictional-customer-two'); await createTask(page);
  expect((await readStudio(page)).tasks.at(-1).customerId).toBe('fictional-customer-two');
  await card(page, firstName).getByRole('button', { name: 'View follow-ups', exact: true }).click();
  await page.getByRole('button', { name: `Open customer details for ${firstName}`, exact: true }).click();
  await page.getByRole('dialog').getByLabel('Full name').fill('Fictional Renamed Customer');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  const saved = await readStudio(page);
  expect(saved.contacts[0].name).toBe(firstName);
  expect(saved.contacts[1].name).toBe('Fictional Renamed Customer');
  expect(saved.tasks.at(-1).customerId).toBe('fictional-customer-two');
  await expect(linkedTask(page, 'Fictional linked follow-up').locator('.appointment-task-context')).toContainText('Fictional Renamed Customer');
  await page.getByRole('button', { name: 'Appointments', exact: true }).click();
  await expect(card(page, 'Fictional Renamed Customer')).toBeVisible();
  await page.getByLabel('Status for Fictional Renamed Customer', { exact: true }).selectOption('Checked in');
  await expect(page.locator('.appointment-feedback')).toContainText('Fictional Renamed Customer');
});

test('blocked task saves leave the form open and do not add a task in memory or storage', async ({ page }) => {
  await open(page); await link(page);
  const original = await readStudio(page);
  await page.evaluate(key => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(name, value) { if (name === key) throw new DOMException('Storage blocked', 'QuotaExceededError'); return set.call(this, name, value); };
  }, studioKey);
  await page.getByRole('button', { name: `Create follow-up for ${firstName}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create appointment follow-up', exact: true });
  await dialog.getByRole('button', { name: 'Save follow-up', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('No task was added');
  expect(await readStudio(page)).toEqual(original);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Follow-ups/ }).click();
  await expect(page.locator('.task')).toHaveCount(original.tasks.length);
});

test('mobile follow-up form validates and escapes text in linked appointment and task views', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  const fixture = studioFixture(); fixture.contacts[0].name = '<img src=x onerror="window.injected=true">';
  await page.evaluate(({ key, fixture }) => localStorage.setItem(key, JSON.stringify(fixture)), { key: studioKey, fixture });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await open(page); await link(page);
  const name = fixture.contacts[0].name;
  await expect(card(page, name).locator('h3 img')).toHaveCount(0);
  await page.getByRole('button', { name: `Create follow-up for ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create appointment follow-up', exact: true });
  await expect(dialog.getByLabel('Task title (required)', { exact: true })).toBeFocused();
  await dialog.getByLabel('Task title (required)', { exact: true }).fill('   ');
  await dialog.getByRole('button', { name: 'Save follow-up', exact: true }).click();
  await expect(dialog.getByLabel('Task title (required)', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  const title = '<script>window.injected=true</script>';
  await dialog.getByLabel('Task title (required)', { exact: true }).fill(title);
  await dialog.getByLabel('Task details (optional)', { exact: true }).fill('<b>Fictional details</b>');
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole('button', { name: 'Save follow-up', exact: true }).click();
  await card(page, name).getByRole('button', { name: 'View follow-ups', exact: true }).click();
  const task = linkedTask(page, title);
  await expect(task).toContainText('<b>Fictional details</b>');
  await expect(task.locator('script, img, b')).toHaveCount(0);
  expect(await page.evaluate(() => window.injected)).toBeUndefined();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('bridge rejects duplicate open tasks using latest studio state without touching contacts or campaigns', () => {
  const state = studioFixture(); let saves = 0;
  const bridge = createAppointmentStudioBridge({ getState: () => state, save: () => { saves++; return true; } });
  const appointment = { id: 'fictional-appointment', guest: firstName, customerId: 'fictional-customer-one', date: today, time: '12:00', service: 'Salt Cave Session', status: 'Confirmed', firstVisit: false,
    standing: '', summary: '', notes: '', preparationNeeded: false, prepared: false };
  const contacts = structuredClone(state.contacts); const campaigns = structuredClone(state.campaigns);
  expect(bridge.createFollowup(appointment, 'Fictional task', '').ok).toBe(true);
  expect(bridge.createFollowup(appointment, 'Duplicate task', '').ok).toBe(false);
  expect(saves).toBe(1);
  state.tasks.at(-1).done = true;
  expect(bridge.createFollowup(appointment, 'Fictional later task', '').ok).toBe(true);
  expect(saves).toBe(2);
  expect(state.contacts).toEqual(contacts); expect(state.campaigns).toEqual(campaigns);
  expect(state.tasks).toHaveLength(3);
});
