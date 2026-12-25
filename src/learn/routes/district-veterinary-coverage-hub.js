export default [
  {
    path: 'district-veterinary-coverage-hub',
    title: 'District Public Veterinary Service Coverage & Mobile Camp Notice Hub',
    summary:
      'Organize official district veterinary service records, mobile camp notices, document dependencies, process milestones, enquiry checklists, acknowledgement references, stale-source warnings, and unverified community observations separately from private notes.',
    load: () =>
      import('../../features/districtVeterinaryCoverageHub/DistrictVeterinaryCoverageHub.jsx'),
  },
];
