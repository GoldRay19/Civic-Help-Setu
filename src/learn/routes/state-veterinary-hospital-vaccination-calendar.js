export default [
  {
    path: 'state-veterinary-hospital-vaccination-calendar',
    title: 'State Veterinary Hospital Service Availability & Livestock Vaccination Calendar',
    summary:
      'Browse government veterinary facilities, published service schedules, DAHD/LHDCP livestock vaccination drives, and emergency contact channels with update timestamps, species/service filters, and privacy-safe inaccuracy or accessibility reporting drafts.',
    load: () =>
      import('../../features/stateVeterinaryVaccinationCalendar/StateVeterinaryCalendar.jsx'),
  },
];
