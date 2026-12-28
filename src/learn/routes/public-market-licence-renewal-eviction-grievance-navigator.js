export default [
  {
    path: 'public-market-licence-renewal-eviction-grievance-navigator',
    title: 'Public Market Licence Renewal and Eviction Grievance Navigator',
    summary:
      'Jurisdiction-aware local-body guide for market stall licence renewal, fee disputes, show-cause or eviction notices, allotment records, evidence checklists, and official appeal or grievance channels. Links every rule and authority detail to official sources with transparent handling of outdated, conflicting, incomplete, or unavailable local bylaws.',
    load: () =>
      import(
        '../../features/publicMarketLicenceEvictionNavigator/PublicMarketLicenceEvictionNavigator.jsx'
      ),
  },
];
