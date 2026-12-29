export default [
  {
    path: 'social-audit-finding-follow-up-corrective-action-register',
    title: 'Social Audit Finding Follow-Up and Corrective Action Register',
    summary:
      'Jurisdiction-aware civic guide and privacy-safe local register for tracking social audit findings, Action Taken Reports (ATRs), document preparation, process stages, source freshness, and safe escalation pathways across central, state, district, and local bodies. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/socialAuditFindingFollowUp/SocialAuditFollowUpRegister.jsx'
      ),
  },
];
