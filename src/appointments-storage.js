import { demoAppointments } from './appointments-data.js';

// This key is independent of the Customer Studio's existing storage.
export const appointmentsStorageKey = 'saltglow-appointments-v1';
export const appointmentStatuses = [
  'Awaiting confirmation', 'Confirmed', 'Checked in', 'Completed', 'Cancelled',
];

// Calendar date in the browser's timezone; UTC dates can change too early/late.
export function localAppointmentDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function readAppointmentProgress(date = localAppointmentDate()) {
  try {
    const raw = localStorage.getItem(appointmentsStorageKey);
    if (raw === null) return { progress: {}, warning: '' };
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Invalid progress');
    // Undated earlier demo data and any other day's data are not today's work.
    if (saved.date !== date) return { progress: {}, warning: '' };
    if (!saved.progress || typeof saved.progress !== 'object' || Array.isArray(saved.progress)) throw new Error('Invalid progress');
    const progress = {};
    for (const appointment of demoAppointments) {
      const record = saved.progress[appointment.id];
      if (!record || typeof record !== 'object') continue;
      progress[appointment.id] = {
        status: appointmentStatuses.includes(record.status) ? record.status : appointment.status,
        prepared: appointment.preparationNeeded && record.prepared === true,
      };
    }
    return { progress, warning: '' };
  } catch {
    return { progress: {}, warning: 'Saved appointment progress could not be read. Showing the demonstration defaults.' };
  }
}

export function saveAppointmentProgress(appointments, date = localAppointmentDate()) {
  try {
    if (date !== localAppointmentDate()) return false;
    const progress = Object.fromEntries(appointments.map(a => [a.id, {
      status: a.status, prepared: a.preparationNeeded && a.prepared === true,
    }]));
    localStorage.setItem(appointmentsStorageKey, JSON.stringify({ date, progress }));
    return true;
  } catch {
    return false;
  }
}

export function resetAppointmentProgress() {
  try {
    localStorage.removeItem(appointmentsStorageKey);
    return true;
  } catch {
    return false;
  }
}
