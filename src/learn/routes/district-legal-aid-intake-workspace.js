export default [
  {
    path: 'district-legal-aid-intake-workspace',
    title: 'District Public Legal Aid Case Intake Readiness & Referral Continuity Workspace',
    summary:
      'Prepare for public legal aid enquiries with jurisdiction-specific versioned guidance, source provenance checks (stale, missing, conflicting, unavailable), separate official records vs resident observations vs private notes, and printable masked checklists — without making administrative decisions.',
    load: () =>
      import('../../features/districtLegalAidIntake/DistrictLegalAidIntakeWorkspace.jsx'),
  },
];
