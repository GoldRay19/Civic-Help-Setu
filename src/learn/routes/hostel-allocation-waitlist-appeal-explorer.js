export default [
  {
    path: 'hostel-allocation-waitlist-appeal-explorer',
    title: 'Public Government Hostel Allocation, Waitlist Movement & Appeal Transparency Explorer',
    summary:
      'Compare documented hostel eligibility rules, application windows, required documents, revised merit lists, official waitlist disclosures, academic-year rollover notices, private milestones, and competent-office appeal checklists — without rank estimation or exposing applicant identities.',
    load: () =>
      import(
        '../../features/hostelAllocationExplorer/HostelAllocationExplorer.jsx'
      ),
  },
];
