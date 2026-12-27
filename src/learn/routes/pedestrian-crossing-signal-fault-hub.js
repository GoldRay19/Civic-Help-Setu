export default [
  {
    path: 'pedestrian-crossing-signal-fault-hub',
    title: 'Pedestrian Crossing Signal Fault & Accessible Detour Reporting Hub',
    summary:
      'Browse verified road authority contacts, separate national-to-municipal rules, inspect accessible detour notices with freshness and conflict flags, and prepare privacy-safe signal fault evidence with draft recovery and a printable summary.',
    load: () =>
      import('../../features/pedestrianCrossingSignalFaultHub/PedestrianCrossingSignalFaultHub.jsx'),
  },
];
