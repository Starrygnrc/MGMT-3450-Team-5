// Fictional daily demonstration schedule, independent of saved CRM contacts.
// Intentionally not sorted: the dashboard orders appointments by their time.
export const demoAppointments = [
  {
    id: 'demo-shopping-jules', time: '16:00', guest: 'Jules Rowan',
    service: 'Private Shopping Experience', firstVisit: false, standing: '',
    preparationNeeded: true, status: 'Confirmed',
    summary: 'Pull simple gold-tone accessories and earth-tone scarves.',
    notes: 'Returning fictional guest. Prefers simple gold-tone accessories and earth-tone scarves. Pull a few options before arrival for a relaxed private-shopping visit.',
  },
  {
    id: 'demo-salt-morgan', time: '09:00', guest: 'Morgan Vale',
    service: 'Salt Cave Session', firstVisit: false, standing: '',
    preparationNeeded: false, status: 'Checked in',
    summary: 'Prefers a quiet welcome and a seat near the entrance.',
    notes: 'Returning fictional guest. Prefers a quiet welcome and a seat near the entrance. Offer a brief introduction to today’s session and let them settle in.',
  },
  {
    id: 'demo-shopping-avery', time: '11:45', guest: 'Avery Linden',
    service: 'Private Shopping Experience', firstVisit: true, standing: '',
    preparationNeeded: true, status: 'Confirmed',
    summary: 'Pull neutral accessories for a graduation celebration.',
    notes: 'First visit for this fictional guest. Shopping for a graduation celebration; prefers neutral colors and simple accessories. Before arrival, pull three accessory options and set aside a browsing area. Walk through the selections together on arrival.',
  },
  {
    id: 'demo-light-ellis', time: '10:30', guest: 'Ellis Marlow',
    service: 'LightStim Red Light Session', firstVisit: false, standing: 'Every week',
    preparationNeeded: false, status: 'Confirmed',
    summary: 'Weekly visit; prefers a brief welcome.',
    notes: 'Returning fictional guest with a weekly standing reservation at this time. Prefers a brief welcome. This example describes one visit only; it does not create future bookings.',
  },
  {
    id: 'demo-salt-robin', time: '14:00', guest: 'Robin Ashford',
    service: 'Salt Cave Session', firstVisit: false, standing: 'Every two weeks',
    preparationNeeded: false, status: 'Awaiting confirmation',
    summary: 'Confirm this visit with the guest; no advance preparation requested.',
    notes: 'Returning fictional guest with an every-two-weeks standing arrangement. No advance preparation is requested. This individual visit is awaiting confirmation; the standing label does not confirm it or reserve future dates.',
  },
  {
    id: 'demo-light-casey', time: '09:45', guest: 'Casey Wren',
    service: 'LightStim Red Light Session', firstVisit: true, standing: '',
    preparationNeeded: false, status: 'Confirmed',
    summary: 'Would appreciate an introduction to the space.',
    notes: 'First visit for this fictional guest. Would appreciate an introduction to the space and a clear explanation of the visit sequence. No additional advance preparation is requested.',
  },
];
