export default [
  {
    path: 'emergency-sanitation-waste-directory',
    title: 'Emergency Sanitation & Safe Waste Collection Service Directory',
    summary:
      'Directory of officially announced emergency sanitation facilities, temporary toilets, waste collection points, and hazardous waste reporting channels with routine-vs-hazard separation, source dates, duplicate & hours-change detection, and a privacy-safe review queue.',
    load: () =>
      import(
        '../../features/emergencySanitationWasteDirectory/EmergencySanitationWasteDirectory.jsx'
      ),
  },
];
