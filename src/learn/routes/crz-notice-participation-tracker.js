export default [
  {
    path: 'crz-notice-participation-tracker',
    title: 'Public CRZ notice comment & hearing participation tracker',
    summary:
      'Track Coastal Regulation Zone notices, corrigenda, deadline extensions, hearing venues, document replacements, and contributor-private versioned comment drafts without inferring legal status.',
    load: () => import('../../features/crzNoticeTracker/CrzNoticeTracker.jsx'),
  },
];
