export default [
  {
    path: 'public-toilet-maintenance-contract-complaint-tracker',
    title: 'Public Toilet Maintenance Contract and Service Quality Complaint Tracker',
    summary:
      'City-level civic workflow for reporting unusable public toilets, water/sanitation gaps, accessibility failures, and unclear user charges, with agency-aware routing, contract disclosure checks, evidence checklists, source freshness audit, and consent-gated local follow-up history. Independent informational aid only — no government affiliation or live status.',
    load: () =>
      import(
        '../../features/publicToiletContractTracker/PublicToiletContractTracker.jsx'
      ),
  },
];
