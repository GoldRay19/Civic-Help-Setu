export default [
  {
    path: 'public-office-appointment-token-queue-navigator',
    title: 'Public Office Appointment, Token and Queue Accessibility Navigator',
    summary:
      'Jurisdiction-aware civic guide to official appointment and token systems, walk-in and offline fallbacks, priority accessibility assistance, document checklists, transparent unconfirmed live-queue handling, and official complaint escalation routes. Independent informational tool — not a government portal or booking service.',
    load: () =>
      import(
        '../../features/publicOfficeAppointmentTokenQueueNavigator/PublicOfficeAppointmentTokenQueueNavigator.jsx'
      ),
  },
];
