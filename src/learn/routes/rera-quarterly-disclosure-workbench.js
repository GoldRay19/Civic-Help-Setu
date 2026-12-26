export default [
  {
    path: 'rera-quarterly-disclosure-workbench',
    title: 'RERA Project Quarterly Disclosure Completeness & Buyer Query Workbench',
    summary:
      'Locate official RERA quarterly disclosures across separated national, state, district, municipal, and agency rule layers, compare reporting periods, flag missing/stale/conflicting filings, and prepare privacy-safe, evidence-backed buyer queries.',
    load: () => import('../../features/reraQuarterlyDisclosure/ReraQuarterlyDisclosureWorkbench.jsx'),
  },
];
