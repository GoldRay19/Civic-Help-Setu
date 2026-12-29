export default [
  {
    path: 'portal-outage-offline-alternatives',
    title: 'Government Service Portal Outage & Offline Application Alternatives',
    summary:
      'Verified directory of official offline counters, assisted service centres, helplines, and written/postal submission procedures when portals are inaccessible, with mandatory official source attribution, jurisdiction-aware routing, expiry dates, checklists, follow-up steps, and admin maintenance.',
    load: () =>
      import(
        '../../features/portalOutageOfflineAlternatives/PortalOutageOfflineAlternatives.jsx'
      ),
  },
];
