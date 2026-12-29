export default [
  {
    path: 'district-legal-aid-transparency-portal',
    title: 'District Legal Aid Eligibility, Application and Case-Assignment Transparency Portal',
    summary:
      'State-aware informational guide to free legal aid eligibility categories, official application channels, required declarations, public process milestones, source freshness checks, and privacy-safe checklists for reporting inaccessible services or unexplained delays. Does not submit applications or verify eligibility.',
    load: () =>
      import(
        '../../features/districtLegalAidTransparencyPortal/DistrictLegalAidTransparencyPortal.jsx'
      ),
  },
];
