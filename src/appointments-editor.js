import { appointmentErrors, appointmentServices, appointmentStatuses, escapeHTML as esc, standingFrequencies } from './appointments-model.js';

export function openAppointmentEditor(container, { appointment, date, customers = [], onSave }) {
  const trigger = document.activeElement;
  const a = appointment || { guest: '', date, time: '', service: '', status: 'Confirmed', firstVisit: false,
    standing: '', summary: '', notes: '', preparationNeeded: false };
  const dialog = document.createElement('dialog');
  dialog.className = 'appointment-editor';
  dialog.setAttribute('aria-labelledby', 'appointment-editor-title');
  dialog.setAttribute('aria-describedby', 'appointment-editor-notice');
  const options = (values, selected, emptyLabel = '') => values.map(v => `<option value="${esc(v)}"${v === selected ? ' selected' : ''}>${esc(v || emptyLabel)}</option>`).join('');
  const field = (name, label, control) => `<label for="appointment-field-${name}">${label}</label>${control}<p id="appointment-error-${name}" class="appointment-field-error"></p>`;
  const attributes = name => `id="appointment-field-${name}" name="${name}" aria-describedby="appointment-error-${name}"`;
  dialog.innerHTML = `<form novalidate>
    <div class="dialog-header"><h2 id="appointment-editor-title">${appointment ? 'Edit appointment' : 'Add appointment'}</h2><button type="button" class="button secondary" data-close aria-label="Close appointment form">Close</button></div>
    <p id="appointment-editor-notice">Only enter fictional demonstration information. Do not enter real customer, health, or payment information.</p>
    <p class="appointment-validation" role="alert" tabindex="-1"></p>
    <div class="appointment-form-grid">
      <div class="appointment-form-wide">${field('customerId', 'Customer link (optional)', `<select ${attributes('customerId')}><option value="">No linked customer</option>${a.customerId && !customers.some(c => c.id === a.customerId) ? `<option value="${esc(a.customerId)}" selected>Previously linked customer (unavailable)</option>` : ''}${customers.map(c => `<option value="${esc(c.id)}"${c.id === a.customerId ? ' selected' : ''}>${esc(c.name)}${c.email ? ` · ${esc(c.email)}` : ''}</option>`).join('')}</select>`)}<p class="appointment-link-help">Choose an existing fictional customer to fill the guest name. Preferences and notes stay as entered for this visit. No customer record is changed.</p></div>
      <div>${field('guest', 'Guest name (required)', `<input ${attributes('guest')} value="${esc(a.guest)}" required maxlength="100" autocomplete="off" autofocus>`)}</div>
      <div>${field('date', 'Date (required)', `<input ${attributes('date')} type="date" value="${esc(a.date)}" min="0001-01-01" max="9999-12-31" required>`)}</div>
      <div>${field('time', 'Time (required)', `<input ${attributes('time')} type="time" value="${esc(a.time)}" required>`)}</div>
      <div>${field('service', 'Service (required)', `<select ${attributes('service')} required>${options(['', ...appointmentServices], a.service, 'Choose a service')}</select>`)}</div>
      <div>${field('status', 'Status (required)', `<select ${attributes('status')} required>${options(appointmentStatuses, a.status)}</select>`)}</div>
      <div>${field('visitType', 'Guest visit type (required)', `<select ${attributes('visitType')} required><option value="returning"${!a.firstVisit ? ' selected' : ''}>Returning guest</option><option value="first"${a.firstVisit ? ' selected' : ''}>First-time guest</option></select>`)}</div>
      <div>${field('standing', 'Standing reservation (optional)', `<select ${attributes('standing')}>${options(standingFrequencies, a.standing, 'None')}</select>`)}</div>
      <div>${field('preparationNeeded', 'Preparation required (required)', `<select ${attributes('preparationNeeded')} required>${options(['No', 'Yes'], a.preparationNeeded ? 'Yes' : 'No')}</select>`)}</div>
      <div class="appointment-form-wide">${field('summary', 'Preference summary (optional)', `<input ${attributes('summary')} value="${esc(a.summary)}" maxlength="150" autocomplete="off">`)}</div>
      <div class="appointment-form-wide">${field('notes', 'Complete notes (optional)', `<textarea ${attributes('notes')} rows="4" maxlength="2000">${esc(a.notes)}</textarea>`)}</div>
    </div>
    <div class="dialog-footer"><button type="button" class="button secondary" data-close>Cancel</button><button type="submit" class="button primary">Save appointment</button></div>
  </form>`;
  container.append(dialog);
  const form = dialog.querySelector('form');
  function applyCustomer() {
    const contact = customers.find(c => c.id === form.elements.customerId.value);
    form.elements.guest.readOnly = Boolean(contact);
    if (contact) form.elements.guest.value = contact.name;
  }
  form.elements.customerId.addEventListener('change', applyCustomer);
  applyCustomer();
  dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => {
    dialog.remove();
    (trigger?.isConnected ? trigger : container.querySelector('#appointment-add')).focus();
  });
  function clearError(control) {
    if (!control.name) return;
    control.removeAttribute('aria-invalid');
    dialog.querySelector(`#appointment-error-${control.name}`).textContent = '';
  }
  form.addEventListener('input', event => clearError(event.target));
  form.addEventListener('change', event => clearError(event.target));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const record = {
      // The controller assigns new IDs after checking every stored date.
      id: appointment?.id || '',
      guest: data.get('guest').trim(), date: data.get('date'), time: data.get('time'),
      service: data.get('service'), status: data.get('status'),
      firstVisit: data.get('visitType') === 'first' ? true : data.get('visitType') === 'returning' ? false : undefined,
      standing: data.get('standing'), summary: data.get('summary').trim(), notes: data.get('notes').trim(),
      preparationNeeded: data.get('preparationNeeded') === 'Yes',
      prepared: data.get('preparationNeeded') === 'Yes' && Boolean(appointment?.preparationNeeded && appointment?.prepared),
      ...(data.get('customerId') ? { customerId: data.get('customerId') } : {}),
    };
    const errors = appointmentErrors(record);
    if (record.customerId && !customers.some(c => c.id === record.customerId)) errors.customerId = 'This customer is unavailable. Choose an existing customer or No linked customer.';
    for (const control of form.elements) clearError(control);
    for (const [name, message] of Object.entries(errors)) {
      form.elements[name].setAttribute('aria-invalid', 'true');
      dialog.querySelector(`#appointment-error-${name}`).textContent = message;
    }
    if (Object.keys(errors).length) {
      dialog.querySelector('.appointment-validation').textContent = 'Please correct the highlighted fields before saving.';
      form.elements[Object.keys(errors)[0]].focus();
      return;
    }
    onSave(record);
    dialog.close();
  });
  dialog.showModal();
}
