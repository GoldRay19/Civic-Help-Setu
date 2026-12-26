export default [
  {
    path: 'community-asset-lease-register',
    title: 'Public Community Asset Lease Renewal & Fee Disclosure Register',
    summary:
      'Explore community asset lease renewal notices, published fee disclosure pointers, document dependencies, milestones, status history, enquiry preparation, and stale-source or correction flags — keeping official records separate from unverified community observations and private user notes.',
    load: () =>
      import('../../features/communityAssetLeaseRegister/CommunityAssetLeaseRegister.jsx'),
  },
];
