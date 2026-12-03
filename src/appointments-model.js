import { demoAppointments } from './appointments-data.js';

export const appointmentStatuses = ['Awaiting confirmation', 'Confirmed', 'Checked in', 'Completed', 'Cancelled'];
export const appointmentServices = ['Salt Cave Session', 'LightStim Red Light Session', 'Private Shopping Experience'];
export const standingFrequencies = ['', 'Every week', 'Every two weeks', 'Every four weeks', 'Every month'];
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function localAppointmentDate(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function validAppointmentDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01' || value > '9999-12-31') return false;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && localAppointmentDate(date) === value;
}
export function shiftAppointmentDate(value, amount) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  const next = localAppointmentDate(date);
  return validAppointmentDate(next) ? next : null;
}
export const preparationClosed = a => ['Cancelled', 'Completed'].includes(a.status);
export const outstandingPreparation = a => a.preparationNeeded && !a.prepared && !preparationClosed(a);

let idSequence = 0;
export function appointmentIds(store) {
  return new Set(Object.values(store.dates).flat().map(a => a.id));
}

// Reserve the result immediately so batch creation cannot reuse an ID. The
// occupied set must include every stored date, including the date being reset.
export function createAppointmentId(occupied, cryptoProvider = globalThis.crypto) {
  let token;
  try {
    const uuid = cryptoProvider?.randomUUID?.();
    if (typeof uuid === 'string' && /^[a-zA-Z0-9_-]{1,70}$/.test(uuid)) token = uuid;
  } catch { /* Fall through to random bytes or the checked local counter. */ }
  if (!token) {
    try {
      const bytes = new Uint8Array(16);
      cryptoProvider.getRandomValues(bytes);
      token = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    } catch {
      token = `local-${Date.now().toString(36)}-${(++idSequence).toString(36)}`;
    }
  }
  const base = `appt-${token}`;
  let id = base;
  // Also protects against a repeating/mocked random source and reloads where
  // previously generated fallback IDs are already in the stored schedules.
  while (occupied.has(id)) id = `${base}-${(++idSequence).toString(36)}`;
  occupied.add(id);
  return id;
}

export function repairAppointmentIds(store) {
  const occupied = appointmentIds(store);
  const seen = new Set();
  const repairs = [];
  for (const records of Object.values(store.dates)) {
    for (const appointment of records) {
      if (seen.has(appointment.id)) {
        appointment.id = createAppointmentId(occupied);
        repairs.push(appointment);
      }
      seen.add(appointment.id);
    }
  }
  return repairs;
}

export function defaultAppointments(date, occupied) {
  return demoAppointments.map(a => ({ ...a, id: createAppointmentId(occupied), date, prepared: false }));
}

// The same validation protects form entries and records loaded from storage.
export function appointmentErrors(a) {
  const errors = {};
  if (typeof a.guest !== 'string' || !a.guest.trim() || a.guest.length > 100) errors.guest = 'Enter a fictional guest name (1–100 characters).';
  if (!validAppointmentDate(a.date)) errors.date = 'Choose a valid local calendar date.';
  if (typeof a.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) errors.time = 'Choose a valid appointment time.';
  if (!appointmentServices.includes(a.service)) errors.service = 'Choose one of the three services.';
  if (!appointmentStatuses.includes(a.status)) errors.status = 'Choose an appointment status.';
  if (typeof a.firstVisit !== 'boolean') errors.visitType = 'Choose first-time or returning guest.';
  if (!standingFrequencies.includes(a.standing)) errors.standing = 'Choose a standing-reservation frequency or None.';
  if (typeof a.summary !== 'string' || a.summary.length > 150) errors.summary = 'Keep the preference summary to 150 characters or fewer.';
  if (typeof a.notes !== 'string' || a.notes.length > 2000) errors.notes = 'Keep complete notes to 2,000 characters or fewer.';
  if (typeof a.preparationNeeded !== 'boolean') errors.preparationNeeded = 'Choose whether preparation is required.';
  if (a.customerId !== undefined && (typeof a.customerId !== 'string' || a.customerId.length > 200)) errors.customerId = 'Choose an existing customer or leave the appointment unlinked.';
  return errors;
}
export function normalizeAppointment(a, date) {
  if (!a || typeof a !== 'object' || Object.keys(appointmentErrors(a)).length || a.date !== date
      || typeof a.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(a.id) || typeof a.prepared !== 'boolean') return null;
  return { id: a.id, guest: a.guest.trim(), date, time: a.time, service: a.service, status: a.status,
    firstVisit: a.firstVisit, standing: a.standing, summary: a.summary.trim(), notes: a.notes.trim(),
    preparationNeeded: a.preparationNeeded, prepared: a.preparationNeeded && a.prepared,
    ...(a.customerId ? { customerId: a.customerId } : {}) };
}
