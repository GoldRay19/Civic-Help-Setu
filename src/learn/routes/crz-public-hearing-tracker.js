export default [
  {
    path: 'crz-public-hearing-tracker',
    title: 'CRZ Public Hearing Document & Objection Tracker',
    summary:
      'Locate Coastal Regulation Zone notices by coastal district, project ID and issuing authority; inspect linked amendments, postponements, cancellations and project phases; review document accessibility and map alt text; flag missing annexures or broken links; keep community concerns and local non-legal notes separate; and print hearing preparation packs.',
    load: () =>
      import(
        '../../features/crzPublicHearingTracker/CrzPublicHearingTracker.jsx'
      ),
  },
];
