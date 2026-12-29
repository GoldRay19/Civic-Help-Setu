export default [
  {
    path: 'municipal-building-safety-complaint-structural-risk-referral',
    title: 'Municipal Building Safety Complaint & Structural Risk Referral',
    summary:
      'Jurisdiction-aware civic workflow across central codes (NBC 2016, NDMA/DM Act, ERSS 112), state municipal statutes, district disaster/legal safeguards, and local-body engineering desks—with document checklists, notice status glossary, source freshness provenance, privacy-safe local tracking, and safe escalation. Information and navigation aid only.',
    load: () =>
      import(
        '../../features/municipalBuildingSafetyReferral/MunicipalBuildingSafetyReferralWorkflow.jsx'
      ),
  },
];
