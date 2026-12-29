export default [
  {
    path: 'public-road-work-quality-inspection-defect-liability-follow-up',
    title: 'Public Road Work Quality Inspection & Defect Liability Follow-Up',
    summary:
      'Jurisdiction-aware civic workflow across central (MoRTH/NHAI, PMGSY/OMMS, CPWD, CPGRAMS, RTI, ERSS 112), state PWD, district, and local-body road engineering desks—with document checklists, DLP process stages, source freshness provenance, privacy-safe local tracking, and safe escalation. Information and navigation aid only.',
    load: () =>
      import(
        '../../features/publicRoadWorkQualityDlpFollowUp/PublicRoadWorkQualityDlpWorkflow.jsx'
      ),
  },
];
