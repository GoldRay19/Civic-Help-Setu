export default [
  {
    path: 'district-queue-access',
    title: 'District service centre queue access and appointment reliability',
    summary:
      'Find Punjab Sewa Kendra guidance, compare booked and actual counter times and prepare a private follow-up checklist.',
    load: () => import('../../features/districtQueue/Monitor.jsx'),
  },
];
