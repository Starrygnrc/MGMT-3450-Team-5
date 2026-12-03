import { escapeHTML as esc } from './appointments-model.js';

export function openAppointmentFollowup(container, { appointment, customer, onCreate, afterSaveFocus }) {
  const trigger = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'appointment-editor appointment-followup-editor';
  dialog.setAttribute('aria-labelledby', 'appointment-followup-title');
  dialog.innerHTML = `<form novalidate>
    <div class="dialog-header"><h2 id="appointment-followup-title">Create appointment follow-up</h2><button type="button" class="button secondary" data-close aria-label="Close follow-up form">Close</button></div>
    <p>Customer: <strong>${esc(customer.name)}</strong><br>Appointment: ${esc(appointment.date)} at ${esc(appointment.time)} · ${esc(appointment.service)}</p>
    <p>Use fictional demonstration information only. Saving adds a task to the existing Follow-ups screen; no message will be sent.</p>
    <p class="appointment-validation" role="alert"></p>
    <label for="appointment-followup-task">Task title (required)</label><input id="appointment-followup-task" name="title" required maxlength="150" value="${esc(`Follow up about ${appointment.service}`)}" aria-describedby="appointment-followup-error" autofocus>
    <p id="appointment-followup-error" class="appointment-field-error"></p>
    <label for="appointment-followup-detail">Task details (optional)</label><textarea id="appointment-followup-detail" name="detail" rows="3" maxlength="1000" aria-describedby="appointment-followup-error"></textarea>
    <div class="dialog-footer"><button type="button" class="button secondary" data-close>Cancel</button><button type="submit" class="button primary">Save follow-up</button></div>
  </form>`;
  container.append(dialog);
  const form = dialog.querySelector('form');
  dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => {
    dialog.remove();
    (trigger?.isConnected ? trigger : afterSaveFocus?.() || container.querySelector('#appointment-add')).focus();
  });
  form.addEventListener('input', () => {
    for (const field of [form.elements.title, form.elements.detail]) field.removeAttribute('aria-invalid');
    dialog.querySelector('#appointment-followup-error').textContent = '';
    dialog.querySelector('[role=alert]').textContent = '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const title = form.elements.title.value.trim();
    const detail = form.elements.detail.value.trim();
    if (!title || title.length > 150 || detail.length > 1000) {
      const field = !title || title.length > 150 ? form.elements.title : form.elements.detail;
      field.setAttribute('aria-invalid', 'true');
      dialog.querySelector('#appointment-followup-error').textContent = 'Enter a task title (1–150 characters) and keep details to 1,000 characters or fewer.';
      field.focus();
      return;
    }
    const result = onCreate(title, detail);
    if (!result.ok) { dialog.querySelector('[role=alert]').textContent = result.message; return; }
    dialog.close();
  });
  dialog.showModal();
}
