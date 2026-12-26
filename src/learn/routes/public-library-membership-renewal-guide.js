export default [
  {
    path: 'public-library-membership-renewal-guide',
    title: "Public Library Membership Renewal Fee and Document Guide",
    summary: "A source-first citizen workspace for public library membership renewal fee and document guide.",
    load: () => import('../../features/publicLibraryMembershipRenewal/PublicLibraryMembershipRenewalWorkspace.jsx'),
  },
];
