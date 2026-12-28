export default [
  {
    path: 'ewaste-takeback-tracker',
    title: 'E-Waste Producer Take-Back and Recycling Receipt Tracker',
    summary:
      'Official CPCB verification routes, role-aware take-back directory, safe handover preparation and receipt tracking.',
    load: () => import('../../features/nsoc26-3194-ewaste/EWasteTakebackTracker.jsx'),
  },
];
