export default [
  {
    path: 'hostel-mess-contract-explorer',
    title: 'Public State Student Hostel Mess Contract & Food Service Inspection Disclosure',
    summary:
      'Connect published hostel mess contracts, weekly menu obligations, food-service inspection summaries, anonymized grievance responses, and authority action notices with provenance, checksums, version history, and clear separation of official, derived, and community-submitted records.',
    load: () =>
      import('../../features/hostelMessContractExplorer/HostelMessContractExplorer.jsx'),
  },
];
