import { demoAppointments } from './appointments-data.js';
import './appointments.css';

const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

const visitTypes = [
  ['all', 'All visit types'], ['first', 'First-time guests'],
  ['returning', 'Returning guests'], ['standing', 'Standing reservations'],
  ['preparation', 'Preparation needed'],
];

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
      <span class="appointment-status">Status: ${escapeHTML(a.status)}</span>
      <div class="appointment-badges">
        <span class="appointment-badge ${a.firstVisit ? 'appointment-first' : ''}">${a.firstVisit ? 'First-time guest' : 'Returning guest'}</span>
        ${a.standing ? `<span class="appointment-badge appointment-standing">Standing reservation · ${escapeHTML(a.standing)}</span>` : ''}
        ${a.preparationNeeded ? '<span class="appointment-badge appointment-preparation">Preparation needed</span>' : ''}
      </div>
    </div>
  </li>`;
}

// Mounted after shared navigation renders. Filter state and listeners stay local
// to this screen and never change the existing browser-storage data format.
export function mountAppointments(container) {
  const appointments = [...demoAppointments].sort((a, b) => a.time.localeCompare(b.time));
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const metrics = [
    ['Total appointments today', appointments.length],
    ['First-time guests', appointments.filter(a => a.firstVisit).length],
    ['Standing reservations', appointments.filter(a => a.standing).length],
    ['Appointments requiring preparation', appointments.filter(a => a.preparationNeeded).length],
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
  const matchesVisit = {
    all: () => true, first: a => a.firstVisit, returning: a => !a.firstVisit,
    standing: a => Boolean(a.standing), preparation: a => a.preparationNeeded,
  };
  function updateResults() {
    const visible = appointments.filter(a =>
      (serviceFilter.value === 'all' || a.service === serviceFilter.value)
      && matchesVisit[visitFilter.value](a));
    container.querySelector('.appointment-result-count').textContent =
      `Showing ${visible.length} of ${appointments.length} appointments`;
    container.querySelector('.appointment-list').innerHTML = visible.map(appointmentCard).join('');
    let empty = container.querySelector('.appointment-empty');
    if (!visible.length && !empty) {
      empty = document.createElement('p');
      empty.className = 'empty appointment-empty';
      empty.textContent = 'No appointments match these filters. Try another selection or reset the filters.';
      container.querySelector('.appointment-list').after(empty);
    } else if (visible.length) empty?.remove();
  }
  serviceFilter.addEventListener('change', updateResults);
  visitFilter.addEventListener('change', updateResults);
  container.querySelector('#appointment-reset').addEventListener('click', () => {
    serviceFilter.value = 'all';
    visitFilter.value = 'all';
    updateResults();
  });
  updateResults();
}
