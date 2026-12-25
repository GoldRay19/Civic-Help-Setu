export default [
  {
    path: 'street-vendor-case-workspace',
    title: 'Street vendor survey objection & certificate renewal workspace',
    summary:
      'Organize survey records, certificates, renewal notices, objections, evidence checklists, and hearing updates with masked offline exports.',
    load: () => import('../../features/streetVendorCaseWorkspace/StreetVendorCaseWorkspace.jsx'),
  },
];
