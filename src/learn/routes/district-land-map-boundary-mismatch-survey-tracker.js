export default [
  {
    path: 'district-land-map-boundary-mismatch-survey-tracker',
    title: 'District Land Record Map Boundary Mismatch & Survey Request Case Tracker',
    summary:
      'Compare textual land records, cadastral maps, and on-ground boundaries without asserting ownership; review certified-copy checklists, survey request stages, objection evidence, revenue-office escalation paths, and dated official state/district portal links.',
    load: () =>
      import(
        '../../features/districtLandMapMismatchTracker/DistrictLandMapMismatchTracker.jsx'
      ),
  },
];
