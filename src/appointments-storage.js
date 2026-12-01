import { demoAppointments } from './appointments-data.js';
import { appointmentIds, appointmentStatuses, defaultAppointments, localAppointmentDate, normalizeAppointment, repairAppointmentIds, validAppointmentDate } from './appointments-model.js';

export const appointmentsStorageKey = 'saltglow-appointments-v2';
export const legacyAppointmentsStorageKey = 'saltglow-appointments-v1';
const emptyStore = () => ({ version: 2, dates: {} });
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function readAppointmentStore() {
  try {
    const raw = localStorage.getItem(appointmentsStorageKey);
    if (raw !== null) {
      const saved = JSON.parse(raw);
      if (!isObject(saved) || saved.version !== 2 || !isObject(saved.dates)) throw new Error('Invalid appointment store');
      const store = emptyStore();
      const originals = new Map();
      let invalid = false;
      for (const [date, records] of Object.entries(saved.dates)) {
        if (!validAppointmentDate(date) || !Array.isArray(records)) { invalid = true; continue; }
        store.dates[date] = [];
        for (const record of records) {
          const a = normalizeAppointment(record, date);
          if (!a) { invalid = true; continue; }
          store.dates[date].push(a);
          originals.set(a, record);
        }
      }
      const repaired = repairAppointmentIds(store);
      let repairWarning = '';
      if (repaired.length) {
        for (const a of repaired) originals.get(a).id = a.id;
        try {
          // Persist only ID repairs in the original payload. Do not discard
          // invalid records or change unrelated dates while repairing IDs.
          localStorage.setItem(appointmentsStorageKey, JSON.stringify(saved));
        } catch {
          repairWarning = 'Duplicate appointment IDs were repaired for this screen, but browser storage is unavailable. Repairs could not be saved and may change after refresh.';
        }
      }
      return { store, needsSave: false, repairedIds: repaired.length,
        warning: [invalid ? 'Some saved appointments were invalid and could not be loaded. Valid appointments remain available.' : '', repairWarning].filter(Boolean).join(' ') };
    }
    const store = emptyStore();
    const legacyRaw = localStorage.getItem(legacyAppointmentsStorageKey);
    if (legacyRaw === null) return { store, needsSave: true, warning: '' };
    const legacy = JSON.parse(legacyRaw);
    if (!isObject(legacy) || !validAppointmentDate(legacy.date) || !isObject(legacy.progress)) throw new Error('Invalid legacy progress');
    store.dates[legacy.date] = defaultAppointments(legacy.date, appointmentIds(store)).map((a, index) => {
      const progress = legacy.progress[demoAppointments[index].id];
      if (!isObject(progress)) return a;
      return { ...a, status: appointmentStatuses.includes(progress.status) ? progress.status : a.status,
        prepared: a.preparationNeeded && progress.prepared === true };
    });
    return { store, needsSave: true, warning: '', migrated: true };
  } catch {
    return { store: emptyStore(), needsSave: false,
      warning: 'Saved appointments could not be read. Showing safe demonstration defaults. Saving changes will replace unreadable appointment data only.' };
  }
}

export function ensureTodayAppointments(store) {
  const date = localAppointmentDate();
  if (Object.hasOwn(store.dates, date)) return false;
  store.dates[date] = defaultAppointments(date, appointmentIds(store));
  return true;
}
export function saveAppointmentStore(store) {
  try {
    localStorage.setItem(appointmentsStorageKey, JSON.stringify(store));
    return true;
  } catch { return false; }
}
