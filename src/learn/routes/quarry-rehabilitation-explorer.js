export default [
  {
    path: 'quarry-rehabilitation-explorer',
    title: 'Quarry Rehabilitation Plan Milestone & Post-Closure Monitoring Explorer',
    summary:
      'Public tracker for published quarry closure plans, amendments, categorized milestones (planned dates vs verified completion reports), drainage/slope/revegetation monitoring periods, neutral missing-period flags, complaint channels, glossary, and printable citations.',
    load: () =>
      import(
        '../../features/quarryRehabilitationExplorer/QuarryRehabilitationExplorer.jsx'
      ),
  },
];
