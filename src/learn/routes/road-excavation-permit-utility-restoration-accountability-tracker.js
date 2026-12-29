export default [
  {
    path: 'road-excavation-permit-utility-restoration-accountability-tracker',
    title: 'Road Excavation Permit & Utility Restoration Accountability Tracker',
    summary:
      'Source-backed, jurisdiction-aware tracker separating official references from unverified field reports, comparing excavation vs. restoration deadlines, reviewing conflicting information with a hash-chained audit trail, and routing to verified authorities. Informational guidance only — never issues determinations or submits government applications.',
    load: () =>
      import(
        '../../features/roadExcavationAccountabilityTracker/RoadExcavationAccountabilityTracker.jsx'
      ),
  },
];
