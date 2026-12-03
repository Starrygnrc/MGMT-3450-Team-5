import { appointmentIds, appointmentStatuses, appointmentServices, createAppointmentId, defaultAppointments, escapeHTML as esc, localAppointmentDate,
  outstandingPreparation, preparationClosed, shiftAppointmentDate, validAppointmentDate } from './appointments-model.js';
import { ensureTodayAppointments, readAppointmentStore, saveAppointmentStore } from './appointments-storage.js';
import { openAppointmentEditor } from './appointments-editor.js';
import { openAppointmentFollowup } from './appointments-followup.js';
import './appointments.css';

const visitTypes = [['all', 'All visit types'], ['first', 'First-time guests'], ['returning', 'Returning guests'],
  ['standing', 'Standing reservations'], ['preparation', 'Preparation needed']];
const dateLabel = date => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
let dayRolloverTimer;

function appointmentCard(a, studio) {
  const customer = a.customerId ? studio.customer?.(a.customerId) : null;
  const guest = customer?.name || a.guest;
  const tasks = studio.followups?.(a) || { open: 0, completed: 0 };
  const [hour, minute] = a.time.split(':').map(Number);
  const timeLabel = `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  return `<li class="appointment-card" data-appointment="${esc(a.id)}">
    <div class="appointment-time"><time datetime="${a.date}T${a.time}">${timeLabel}</time><span>Appointment time</span></div>
    <div class="appointment-information"><h3>${esc(guest)}</h3><p class="appointment-service">${esc(a.service)}</p>
      <p class="appointment-customer">${customer ? `Linked customer: ${esc(customer.name)}` : a.customerId ? 'Linked customer unavailable. Edit to select another customer or unlink this visit.' : 'No linked customer'}</p>
      <p class="appointment-preview">${esc(a.summary || 'No preferences recorded.')}</p>
      <details class="appointment-notes"><summary>Complete notes<span class="sr-only"> for ${esc(guest)}</span></summary><p>${esc(a.notes || 'No additional notes recorded.')}</p></details>
      <div class="appointment-row-actions"><button type="button" class="button secondary" id="edit-${esc(a.id)}" data-edit="${esc(a.id)}" aria-label="Edit ${esc(guest)}">Edit</button><button type="button" class="button secondary" id="remove-${esc(a.id)}" data-remove="${esc(a.id)}" aria-label="Remove ${esc(guest)}">Remove</button>
        <button type="button" class="button secondary" id="followup-${esc(a.id)}" data-followup="${esc(a.id)}" aria-label="Create follow-up for ${esc(guest)}" aria-describedby="followup-help-${esc(a.id)}" ${customer && studio.createFollowup && !tasks.open ? '' : 'disabled'}>Create follow-up</button>
        ${tasks.open || tasks.completed ? `<button type="button" class="text-button" data-view-followups="${esc(a.id)}">View follow-ups</button>` : ''}</div>
      <p class="appointment-link-help" id="followup-help-${esc(a.id)}">${!customer ? 'Link an existing customer in Edit to create a follow-up.' : tasks.open ? 'An open follow-up already exists for this customer and visit.' : tasks.completed ? 'Previous follow-up completed. You can create another if needed.' : 'Create a customer-linked task in the existing Follow-ups screen.'}</p>
    </div>
    <div class="appointment-indicators"><label class="appointment-status">Status
      <select id="status-${esc(a.id)}" data-appointment-status="${esc(a.id)}" aria-label="Status for ${esc(guest)}">${appointmentStatuses.map(status => `<option${status === a.status ? ' selected' : ''}>${esc(status)}</option>`).join('')}</select></label>
      <div class="appointment-badges"><span class="appointment-badge ${a.firstVisit ? 'appointment-first' : ''}">${a.firstVisit ? 'First-time guest' : 'Returning guest'}</span>
        ${a.standing ? `<span class="appointment-badge appointment-standing">Standing reservation · ${esc(a.standing)}</span>` : ''}
        ${a.preparationNeeded ? `<span class="appointment-badge ${preparationClosed(a) ? 'appointment-preparation-closed' : a.prepared ? 'appointment-prepared' : 'appointment-preparation'}">${preparationClosed(a) ? 'Preparation closed' : a.prepared ? 'Prepared' : 'Preparation needed'}</span>` : ''}</div>
      ${a.preparationNeeded && !preparationClosed(a) ? `<label class="appointment-preparation-control"><input id="prepared-${esc(a.id)}" type="checkbox" data-appointment-prepared="${esc(a.id)}" aria-label="Preparation completed for ${esc(guest)}" ${a.prepared ? 'checked' : ''}>Preparation completed</label>` : ''}
    </div></li>`;
}

export function mountAppointments(container, studio = {}) {
  clearTimeout(dayRolloverTimer);
  let today = localAppointmentDate();
  let selectedDate = today;
  const loaded = readAppointmentStore();
  const store = loaded.store;
  let automaticSaveAllowed = !loaded.warning;
  const seeded = ensureTodayAppointments(store);
  const storageWarning = 'Browser storage is unavailable. Changes are shown here but may be lost when leaving this screen or refreshing; older saved appointments may return.';
  let initialMessage = loaded.warning || (loaded.repairedIds ? 'Duplicate appointment IDs repaired and saved. All appointments are retained.' : loaded.migrated ? 'Previous appointment progress migrated to its recorded local date.' : 'Appointment changes save automatically in this browser only.');
  if (!loaded.warning && (loaded.needsSave || seeded) && !saveAppointmentStore(store)) initialMessage = storageWarning;
  container.innerHTML = `<div class="appointments-screen">
    <div class="appointment-date-controls" role="group" aria-label="Schedule date navigation">
      <button type="button" class="button secondary" id="appointment-previous">Previous day</button><button type="button" class="button secondary" id="appointment-today">Today</button><button type="button" class="button secondary" id="appointment-next">Next day</button>
      <label for="appointment-selected-date">Selected date<input id="appointment-selected-date" type="date" min="0001-01-01" max="9999-12-31" required></label>
    </div>
    <p class="appointment-day" aria-live="polite"></p>
    <section class="stats appointment-stats" aria-label="Selected date appointment summary"></section>
    <section class="panel appointment-panel" aria-labelledby="appointment-schedule-title">
      <div class="section-top"><div><div class="eyebrow">YOUR DAY, AT A GLANCE</div><h2 id="appointment-schedule-title">Guest schedule</h2></div><span class="appointment-demo">FICTIONAL APPOINTMENTS</span></div>
      <p class="appointment-help">Earliest to latest. Open complete notes for preferences and preparation details. Summary counts describe the complete selected date.</p>
      <div class="appointment-management"><button type="button" class="button primary" id="appointment-add">Add appointment</button><button type="button" class="button secondary" id="appointment-reset-demo">Reset demo appointments</button><p class="appointment-feedback" role="status" aria-live="polite"></p></div>
      <div class="appointment-filters"><label>Service<select id="appointment-service-filter" aria-label="Service"><option value="all">All services</option>${appointmentServices.map(service => `<option>${esc(service)}</option>`).join('')}</select></label>
        <label>Visit type<select id="appointment-visit-filter" aria-label="Visit type">${visitTypes.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label><button type="button" class="button secondary" id="appointment-reset">Reset filters</button></div>
      <p class="appointment-result-count" role="status" aria-live="polite"></p><ol class="appointment-list" aria-label="Appointments in time order"></ol>
    </section><p class="appointment-disclaimer">Demonstration only. Enter fictional information only. Appointments are not connected to the public website and do not reserve services or create recurring bookings.</p>
  </div>`;
  const serviceFilter = container.querySelector('#appointment-service-filter');
  const visitFilter = container.querySelector('#appointment-visit-filter');
  const dateInput = container.querySelector('#appointment-selected-date');
  const list = container.querySelector('.appointment-list');
  const feedback = container.querySelector('.appointment-feedback');
  feedback.textContent = initialMessage;
  const guestName = a => studio.customer?.(a.customerId)?.name || a.guest;
  const appointments = () => [...(store.dates[selectedDate] || [])].sort((a, b) => a.time.localeCompare(b.time) || guestName(a).localeCompare(guestName(b)));
  const matchesVisit = { all: () => true, first: a => a.firstVisit, returning: a => !a.firstVisit, standing: a => Boolean(a.standing), preparation: outstandingPreparation };
  function persist(message, automatic = false) {
    // Reading invalid data must not silently replace it at midnight.
    if (automatic && !automaticSaveAllowed) return;
    const saved = saveAppointmentStore(store);
    if (saved) automaticSaveAllowed = true;
    feedback.textContent = saved ? `${message} Saved in this browser.` : storageWarning;
  }
  function resetFilters() { serviceFilter.value = 'all'; visitFilter.value = 'all'; }
  function refreshLocalDay() {
    const current = localAppointmentDate();
    if (current === today) return false;
    if (selectedDate === today) { selectedDate = current; resetFilters(); }
    today = current;
    if (ensureTodayAppointments(store)) persist('New local day. Today’s demonstration schedule is ready.', true);
    return true;
  }
  function updateResults({ clearNotes = false } = {}) {
    refreshLocalDay();
    const openNotes = new Set(clearNotes ? [] : [...list.querySelectorAll('details[open]')].map(notes => notes.closest('[data-appointment]').dataset.appointment));
    const focusedControl = list.contains(document.activeElement) ? document.activeElement.id : null;
    dateInput.value = selectedDate;
    container.querySelector('.appointment-day').textContent = `${dateLabel(selectedDate)} · Local calendar date · Fictional schedule`;
    const heading = container.closest('main')?.querySelector('h1');
    if (heading) heading.textContent = selectedDate === today ? 'Today’s Appointments' : 'Appointments';
    container.querySelector('#appointment-previous').disabled = !shiftAppointmentDate(selectedDate, -1);
    container.querySelector('#appointment-next').disabled = !shiftAppointmentDate(selectedDate, 1);
    const all = appointments();
    const metrics = [[selectedDate === today ? 'Total appointments today' : 'Total appointments selected date', all.length], ['First-time guests', all.filter(a => a.firstVisit).length], ['Standing reservations', all.filter(a => a.standing).length], ['Appointments requiring preparation', all.filter(outstandingPreparation).length]];
    container.querySelector('.appointment-stats').innerHTML = metrics.map(([label, count]) => `<article class="stat" aria-label="${label}"><div>${label}</div><strong>${count}</strong><small>Across the complete selected schedule</small></article>`).join('');
    const visible = all.filter(a => (serviceFilter.value === 'all' || a.service === serviceFilter.value) && matchesVisit[visitFilter.value](a));
    container.querySelector('.appointment-result-count').textContent = `Showing ${visible.length} of ${all.length} appointments`;
    list.innerHTML = visible.map(a => appointmentCard(a, studio)).join('');
    for (const card of list.querySelectorAll('[data-appointment]')) if (openNotes.has(card.dataset.appointment)) card.querySelector('details').open = true;
    container.querySelector('.appointment-empty')?.remove();
    if (!visible.length) {
      const empty = document.createElement('p'); empty.className = 'empty appointment-empty';
      empty.textContent = all.length ? 'No appointments match these filters. Try another selection or reset the filters.' : 'No appointments for this date. Add a fictional appointment to get started.';
      list.after(empty);
    }
    if (focusedControl) (container.querySelector(`#${focusedControl}`) || list.querySelector('[data-appointment-prepared]') || visitFilter).focus();
  }
  function selectDate(date) {
    if (!validAppointmentDate(date)) { dateInput.value = selectedDate; feedback.textContent = 'Choose a valid local calendar date.'; return; }
    selectedDate = date; resetFilters(); updateResults({ clearNotes: true });
  }
  container.querySelector('#appointment-previous').addEventListener('click', () => selectDate(shiftAppointmentDate(selectedDate, -1)));
  container.querySelector('#appointment-next').addEventListener('click', () => selectDate(shiftAppointmentDate(selectedDate, 1)));
  container.querySelector('#appointment-today').addEventListener('click', () => selectDate(localAppointmentDate()));
  dateInput.addEventListener('change', () => selectDate(dateInput.value));
  function editAppointment(appointment) {
    openAppointmentEditor(container, { appointment, date: selectedDate, customers: studio.listCustomers?.() || [], onSave(record) {
      refreshLocalDay();
      if (appointment) store.dates[appointment.date] = (store.dates[appointment.date] || []).filter(a => a.id !== appointment.id);
      const occupied = appointmentIds(store);
      if (!record.id || occupied.has(record.id)) record.id = createAppointmentId(occupied);
      const destination = store.dates[record.date] ||= [];
      destination.push(record);
      if (selectedDate !== record.date) { selectedDate = record.date; resetFilters(); }
      updateResults(); persist('Appointment saved. Adjust filters if it is hidden.');
    } });
  }
  container.querySelector('#appointment-add').addEventListener('click', () => editAppointment());
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-edit], [data-remove], [data-followup], [data-view-followups]');
    if (!button) return;
    const a = appointments().find(a => a.id === (button.dataset.edit || button.dataset.remove || button.dataset.followup || button.dataset.viewFollowups));
    if (!a) return;
    if (button.hasAttribute('data-edit')) editAppointment(a);
    else if (button.hasAttribute('data-view-followups')) studio.showFollowups?.();
    else if (button.hasAttribute('data-followup')) {
      const customer = studio.customer?.(a.customerId);
      if (!customer || !studio.createFollowup) { feedback.textContent = 'Link an existing customer in Edit before creating a follow-up.'; return; }
      openAppointmentFollowup(container, { appointment: a, customer,
        onCreate(title, detail) {
          const result = studio.createFollowup(a, title, detail);
          if (result.ok) { updateResults(); feedback.textContent = 'Follow-up saved in the existing Follow-ups screen.'; }
          return result;
        }, afterSaveFocus: () => container.querySelector(`[data-view-followups="${a.id}"]`),
      });
    }
    else if (window.confirm(`Remove the fictional appointment for ${guestName(a)} on ${dateLabel(selectedDate)}? Only this appointment will be removed.`)) {
      store.dates[selectedDate] = (store.dates[selectedDate] || []).filter(record => record.id !== a.id);
      updateResults(); persist('Fictional appointment removed.');
    }
  });
  list.addEventListener('change', event => {
    if (refreshLocalDay()) { updateResults(); return; }
    const control = event.target;
    const a = appointments().find(a => a.id === (control.dataset.appointmentStatus || control.dataset.appointmentPrepared));
    if (!a) return;
    if (control.matches('[data-appointment-status]') && appointmentStatuses.includes(control.value)) a.status = control.value;
    else if (control.matches('[data-appointment-prepared]') && a.preparationNeeded && !preparationClosed(a)) a.prepared = control.checked;
    else return;
    updateResults(); persist(`${guestName(a)}: appointment progress updated.`);
  });
  container.querySelector('#appointment-reset-demo').addEventListener('click', () => {
    if (!window.confirm(`Reset demo appointments for ${dateLabel(selectedDate)}? ${selectedDate === localAppointmentDate() ? 'Restore the six original fictional appointments and default progress.' : 'Clear only this date’s fictional appointments.'} Customer, campaign, and follow-up information will stay unchanged.`)) return;
    store.dates[selectedDate] = selectedDate === localAppointmentDate() ? defaultAppointments(selectedDate, appointmentIds(store)) : [];
    updateResults(); persist('Demo appointments reset for the selected date. Other workspace information is unchanged.');
  });
  serviceFilter.addEventListener('change', updateResults); visitFilter.addEventListener('change', updateResults);
  container.querySelector('#appointment-reset').addEventListener('click', () => { resetFilters(); updateResults(); });
  updateResults();
  function watchNextDay() {
    const midnight = new Date(); midnight.setHours(24, 0, 0, 0);
    dayRolloverTimer = setTimeout(() => { if (!container.isConnected) return; updateResults(); watchNextDay(); }, midnight.getTime() - Date.now() + 50);
  }
  watchNextDay();
}
