export default [
  {
    path: 'streetlight-energy-audit-explorer',
    title: 'Streetlight Energy Audit and Repair Contract Disclosure Explorer',
    summary:
      'Explore ward-level streetlight energy audits, separate estimated savings from measured consumption, inspect repair contract periods and overlaps, check missing attachments, and prepare privacy-safe dark-stretch drafts.',
    load: () =>
      import('../../features/streetlightEnergyAudit/StreetlightEnergyAuditExplorer.jsx'),
  },
];
