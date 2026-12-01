import { demoAppointments } from './appointments-data.js';
import { appointmentStatuses, localAppointmentDate, readAppointmentProgress, saveAppointmentProgress, resetAppointmentProgress } from './appointments-storage.js';
import './appointments.css';

const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

const visitTypes = [
  ['all', 'All visit types'], ['first', 'First-time guests'],
  ['returning', 'Returning guests'], ['standing', 'Standing reservations'],
  ['preparation', 'Preparation needed'],
];

const preparationClosed = appointment => ['Cancelled', 'Completed'].includes(appointment.status);
const outstandingPreparation = appointment => appointment.preparationNeeded && !appointment.prepared && !preparationClosed(appointment);
let dayRolloverTimer;

function appointmentCard(appointment) {
  const a = appointment;
  const [hour, minute] = a.time.split(':').map(Number);
  const timeLabel = `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  return `<li class="appointment-card" data-appointment="${escapeHTML(a.id)}">
    <div class="appointment-time"><time datetime="${a.time}">${timeLabel}</time><span>Appointment time</span></div>
    <div class="appointment-information">
      <h3>${escapeHTML(a.guest)}</h3>
      <p class="appointment-service">${escapeHTML(a.service)}</p>
      <p class="appointment-preview">${escapeHTML(a.summary)}</p>
      <details class="appointment-notes">
        <summary>Complete notes<span class="sr-only"> for ${escapeHTML(a.guest)}</span></summary>
        <p>${escapeHTML(a.notes)}</p>
      </details>
    </div>
    <div class="appointment-indicators">
      <label class="appointment-status">Status
        <select id="status-${escapeHTML(a.id)}" data-appointment-status="${escapeHTML(a.id)}" aria-label="Status for ${escapeHTML(a.guest)}">
          ${appointmentStatuses.map(status => `<option${status === a.status ? ' selected' : ''}>${escapeHTML(status)}</option>`).join('')}
        </select>
      </label>
      <div class="appointment-badges">
        <span class="appointment-badge ${a.firstVisit ? 'appointment-first' : ''}">${a.firstVisit ? 'First-time guest' : 'Returning guest'}</span>
        ${a.standing ? `<span class="appointment-badge appointment-standing">Standing reservation · ${escapeHTML(a.standing)}</span>` : ''}
        ${a.preparationNeeded ? `<span class="appointment-badge ${preparationClosed(a) ? 'appointment-preparation-closed' : a.prepared ? 'appointment-prepared' : 'appointment-preparation'}">${preparationClosed(a) ? 'Preparation closed' : a.prepared ? 'Prepared' : 'Preparation needed'}</span>` : ''}
      </div>
      ${a.preparationNeeded && !preparationClosed(a) ? `<label class="appointment-preparation-control"><input id="prepared-${escapeHTML(a.id)}" type="checkbox" data-appointment-prepared="${escapeHTML(a.id)}" aria-label="Preparation completed for ${escapeHTML(a.guest)}" ${a.prepared ? 'checked' : ''}>Preparation completed</label>` : ''}
    </div>
  </li>`;
}

// Mounted after shared navigation renders. Filter state and listeners stay local
// to this screen. Only the appointments-specific storage key is written.
export function mountAppointments(container) {
  clearTimeout(dayRolloverTimer);
  let scheduleDate = localAppointmentDate();
  const saved = readAppointmentProgress(scheduleDate);
  const appointments = demoAppointments.map(a => ({ ...a, prepared: false, ...saved.progress[a.id] }))
    .sort((a, b) => a.time.localeCompare(b.time));
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const metrics = [
    ['Total appointments today', appointments.length],
    ['First-time guests', appointments.filter(a => a.firstVisit).length],
    ['Standing reservations', appointments.filter(a => a.standing).length],
    ['Appointments requiring preparation', appointments.filter(outstandingPreparation).length],
  ];
  const services = [...new Set(appointments.map(a => a.service))].sort();
  container.innerHTML = `<div class="appointments-screen">
    <p class="appointment-day">${escapeHTML(dateLabel)} · Local date · Fictional daily schedule</p>
    <section class="stats appointment-stats" aria-label="Today's appointment summary">
      ${metrics.map(([label, count]) => `<article class="stat" aria-label="${label}"><div>${label}</div><strong>${count}</strong><small>Across today’s complete demo schedule</small></article>`).join('')}
    </section>
    <section class="panel appointment-panel" aria-labelledby="appointment-schedule-title">
      <div class="section-top"><div><div class="eyebrow">YOUR DAY, AT A GLANCE</div><h2 id="appointment-schedule-title">Guest schedule</h2></div><span class="appointment-demo">FICTIONAL APPOINTMENTS</span></div>
      <p class="appointment-help">Earliest to latest. Open complete notes for preferences and preparation details. Summary counts always describe the full day.</p>
      <div class="appointment-management"><button type="button" class="button secondary" id="appointment-reset-demo">Reset demo appointments</button><p class="appointment-feedback" role="status" aria-live="polite"></p></div>
      <div class="appointment-filters">
        <label>Service<select id="appointment-service-filter" aria-label="Service"><option value="all">All services</option>${services.map(service => `<option value="${escapeHTML(service)}">${escapeHTML(service)}</option>`).join('')}</select></label>
        <label>Visit type<select id="appointment-visit-filter" aria-label="Visit type">${visitTypes.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
        <button type="button" class="button secondary" id="appointment-reset">Reset filters</button>
      </div>
      <p class="appointment-result-count" role="status" aria-live="polite"></p>
      <ol class="appointment-list" aria-label="Appointments in time order"></ol>
    </section>
    <p class="appointment-disclaimer">Demonstration only. These fictional appointments repeat for each local day. They are not connected to the public website and do not reserve services or create recurring bookings.</p>
  </div>`;

  const serviceFilter = container.querySelector('#appointment-service-filter');
  const visitFilter = container.querySelector('#appointment-visit-filter');
  const list = container.querySelector('.appointment-list');
  const feedback = container.querySelector('.appointment-feedback');
  const storageWarning = 'Browser storage is unavailable. Changes are shown here but may be lost when leaving this screen or refreshing; older saved progress may return.';
  feedback.textContent = saved.warning || 'Status and preparation progress save automatically in this browser only.';
  const matchesVisit = {
    all: () => true, first: a => a.firstVisit, returning: a => !a.firstVisit,
    standing: a => Boolean(a.standing), preparation: outstandingPreparation,
  };
  function restoreDefaults(progress = {}) {
    for (const appointment of appointments) {
      appointment.status = demoAppointments.find(a => a.id === appointment.id).status;
      appointment.prepared = false;
      Object.assign(appointment, progress[appointment.id]);
    }
  }
  function ensureCurrentDay() {
    const today = localAppointmentDate();
    if (today === scheduleDate) return false;
    scheduleDate = today;
    const current = readAppointmentProgress(today);
    restoreDefaults(current.progress);
    const date = new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    container.querySelector('.appointment-day').textContent = `${date} · Local date · Fictional daily schedule`;
    feedback.textContent = current.warning || 'New local day. Today’s fictional appointment schedule has been loaded.';
    return true;
  }
  function updateResults() {
    ensureCurrentDay();
    const openNotes = new Set([...list.querySelectorAll('details[open]')].map(notes => notes.closest('[data-appointment]').dataset.appointment));
    const focusedControl = list.contains(document.activeElement) ? document.activeElement.id : null;
    const visible = appointments.filter(a =>
      (serviceFilter.value === 'all' || a.service === serviceFilter.value)
      && matchesVisit[visitFilter.value](a));
    container.querySelector('.appointment-result-count').textContent =
      `Showing ${visible.length} of ${appointments.length} appointments`;
    list.innerHTML = visible.map(appointmentCard).join('');
    for (const card of list.querySelectorAll('[data-appointment]')) {
      if (openNotes.has(card.dataset.appointment)) card.querySelector('details').open = true;
    }
    container.querySelector('[aria-label="Appointments requiring preparation"] strong').textContent =
      appointments.filter(outstandingPreparation).length;
    let empty = container.querySelector('.appointment-empty');
    if (!visible.length && !empty) {
      empty = document.createElement('p');
      empty.className = 'empty appointment-empty';
      empty.textContent = 'No appointments match these filters. Try another selection or reset the filters.';
      list.after(empty);
    } else if (visible.length) empty?.remove();
    if (focusedControl) {
      (container.querySelector(`#${focusedControl}`) || list.querySelector('[data-appointment-prepared]') || visitFilter).focus();
    }
  }
  list.addEventListener('change', event => {
    if (ensureCurrentDay()) {
      updateResults();
      return;
    }
    const control = event.target;
    const appointment = appointments.find(a => a.id === (control.dataset.appointmentStatus || control.dataset.appointmentPrepared));
    if (!appointment) return;
    let message;
    if (control.matches('[data-appointment-status]') && appointmentStatuses.includes(control.value)) {
      appointment.status = control.value;
      message = `${appointment.guest}: ${appointment.status}.`;
    } else if (control.matches('[data-appointment-prepared]') && appointment.preparationNeeded && !preparationClosed(appointment)) {
      appointment.prepared = control.checked;
      message = `${appointment.guest}: ${appointment.prepared ? 'Prepared' : 'Preparation needed'}.`;
    } else return;
    const stored = saveAppointmentProgress(appointments, scheduleDate);
    updateResults();
    feedback.textContent = stored ? `${message} Saved in this browser.` : storageWarning;
  });
  container.querySelector('#appointment-reset-demo').addEventListener('click', () => {
    if (!window.confirm('Reset all demo appointment statuses and preparation progress? Customer, campaign, and follow-up information will stay unchanged.')) return;
    const stored = resetAppointmentProgress();
    restoreDefaults();
    updateResults();
    feedback.textContent = stored ? 'Demo appointment statuses and preparation progress reset. Other workspace information is unchanged.' : storageWarning;
  });
  serviceFilter.addEventListener('change', updateResults);
  visitFilter.addEventListener('change', updateResults);
  container.querySelector('#appointment-reset').addEventListener('click', () => {
    serviceFilter.value = 'all';
    visitFilter.value = 'all';
    updateResults();
  });
  updateResults();
  function watchNextDay() {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    dayRolloverTimer = setTimeout(() => {
      if (!container.isConnected) return;
      updateResults();
      watchNextDay();
    }, midnight.getTime() - Date.now() + 50);
  }
  watchNextDay();
}
