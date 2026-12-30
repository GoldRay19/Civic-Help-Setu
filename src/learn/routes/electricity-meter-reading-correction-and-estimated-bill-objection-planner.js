export default [
  {
    path: 'electricity-meter-reading-correction-and-estimated-bill-objection-planner',
    title: 'Electricity Meter Name Transfer and Consumer Account Correction Planner',
    summary:
      'Prepare a utility-specific request for consumer name transfer or account-detail correction, alongside meter-reading disputes, with document, fee-source, privacy and acknowledgement checks.',
    load: () =>
      import('../../features/electricity-meter-reading-correction-and-estimated-bill-objection-planner/Workspace.jsx'),
  },
];
