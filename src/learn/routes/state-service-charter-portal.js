export default [
  {
    path: 'state-service-charter-portal',
    title: 'State Government Service Charter Revision & Compliance Disclosure Portal',
    summary:
      'Versioned registry linking department service standards, official revision notices, effective dates, and raw compliance disclosures — with version diffs, stale/conflict/unavailable visibility, source-health checks, public correction queue, and zero inferred compliance scores.',
    load: () => import('../../features/stateServiceCharterPortal/ServiceCharterPortal.jsx'),
  },
];
