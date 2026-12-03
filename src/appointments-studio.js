import { appointmentErrors, createAppointmentId, escapeHTML as esc } from './appointments-model.js';

// The shared studio owns its state and persistence. Appointment code receives
// narrow callbacks rather than reading/writing a second copy of CRM storage.
export function createAppointmentStudioBridge({ getState, save, showFollowups, onTasksChanged }) {
  function listCustomers() {
    return (getState().contacts || []).filter(c => c && typeof c.id === 'string' && c.id.length > 0 && c.id.length <= 200
      && typeof c.name === 'string' && c.name.trim() && c.name.length <= 100)
      .map(c => ({ id: c.id, name: c.name, email: typeof c.email === 'string' ? c.email : '' }));
  }
  const customer = id => listCustomers().find(c => c.id === id);
  const related = appointment => (getState().tasks || []).filter(t => t.source === 'appointments'
    && t.appointmentId === appointment.id && t.customerId === appointment.customerId);
  function followups(appointment) {
    const tasks = related(appointment);
    return { open: tasks.filter(t => !t.done).length, completed: tasks.filter(t => t.done).length };
  }
  function createFollowup(appointment, title, detail) {
    const state = getState();
    const contact = customer(appointment.customerId);
    if (!contact) return { ok: false, message: 'The linked customer is unavailable. Edit the appointment and select an existing customer.' };
    if (!appointment.id || Object.keys(appointmentErrors(appointment)).length) return { ok: false, message: 'The appointment details could not be verified. Close this form and review the appointment.' };
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 150
      || typeof detail !== 'string' || detail.trim().length > 1000) return { ok: false, message: 'Enter a task title (1–150 characters) and keep details to 1,000 characters or fewer.' };
    if (followups(appointment).open) return { ok: false, message: 'An open follow-up already exists for this customer and appointment. Review it in Follow-ups.' };
    const occupied = new Set(state.tasks.map(record => String(record.id).replace(/^followup-/, '')));
    const task = { id: `followup-${createAppointmentId(occupied)}`, title: title.trim(), detail: detail.trim(), done: false,
      source: 'appointments', customerId: contact.id, customerName: contact.name,
      appointmentId: appointment.id, appointmentDate: appointment.date,
      appointmentTime: appointment.time, appointmentService: appointment.service };
    const originalTasks = state.tasks;
    state.tasks = [...originalTasks, task];
    let stored = false;
    try { stored = save(); } catch { /* Restore the original task list below. */ }
    if (!stored) {
      state.tasks = originalTasks;
      return { ok: false, message: 'The follow-up could not be saved in this browser. No task was added. Free browser storage or enable storage, then try again.' };
    }
    onTasksChanged?.();
    return { ok: true, taskId: task.id };
  }
  function taskContext(task) {
    if (task.source !== 'appointments' || !task.appointmentId) return '';
    const contact = customer(task.customerId);
    const customerLabel = contact
      ? `<button type="button" class="text-button" data-edit-contact="${esc(contact.id)}" aria-label="Open customer details for ${esc(contact.name)}">Customer: ${esc(contact.name)}</button>`
      : `Customer: ${esc(task.customerName || 'Unavailable customer')} (record unavailable)`;
    return `<small class="appointment-task-context">${customerLabel}<span>Appointment at creation: ${esc(task.appointmentDate)} at ${esc(task.appointmentTime)} · ${esc(task.appointmentService)}</span></small>`;
  }
  return { listCustomers, customer, followups, createFollowup, taskContext, showFollowups: () => showFollowups?.() };
}
