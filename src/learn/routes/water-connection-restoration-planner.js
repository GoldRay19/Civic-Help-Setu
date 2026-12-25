export default [
  {
    path: 'water-connection-restoration-planner',
    title: 'Public water connection rejection & road restoration planner',
    summary:
      'Organize delayed or rejected water connection applications separately from excavation, road reinstatement, and service activation. Track multiple departments and contractors, separate official fees from quotations or unverified demands, redact identifiers by default, and generate a follow-up chronology and evidence checklist.',
    load: () =>
      import(
        '../../features/waterConnectionRestorationPlanner/WaterConnectionPlanner.jsx'
      ),
  },
];
