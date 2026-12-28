export default [
  {
    path: 'ec-public-hearing-notice-comment-prep',
    title: 'Environmental Clearance Public Hearing Notice and Comment Preparation',
    summary:
      'Jurisdiction-aware guide for central, state/UT, district, and local-body Environmental Clearance public hearings: check authority routing, review notice completeness, understand process stages, inspect source freshness and data-quality flags, prepare privacy-safe comments locally, draft correction reports, and find safe escalation options.',
    load: () =>
      import(
        '../../features/ecPublicHearingNoticeCommentPrep/EcPublicHearingNoticeCommentPrep.jsx'
      ),
  },
];
