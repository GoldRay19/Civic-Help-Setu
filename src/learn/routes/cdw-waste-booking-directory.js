export default [
  {
    path: 'cdw-waste-booking-directory',
    title: 'Construction and Demolition Waste Booking Directory',
    summary:
      'Current C&D rules, local facility candidates, material segregation, fee-source records and booking preparation.',
    load: () => import('../../features/nsoc26-3193-cd-waste/CDWWasteBookingDirectory.jsx'),
  },
];
