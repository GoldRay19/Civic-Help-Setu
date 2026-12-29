/**
 * @file rural-public-works-social-audit-document-explorer.js
 * @description Auto-discovered Learn route entry for Issue #7494.
 */

export default [
  {
    path: 'rural-public-works-social-audit-document-explorer',
    title: 'Rural Public Works Social Audit Document Explorer',
    summary:
      'Configurable civic explorer for rural public works social audit documents, cross-document conflict review, jurisdiction-aware authority mapping, official portal freshness tracking, and strictly separated unverified community observations. Informational guide only — not a government portal or audit determination.',
    load: () =>
      import(
        '../../features/ruralPublicWorksSocialAuditExplorer/RuralPublicWorksSocialAuditExplorer.jsx'
      ),
  },
];
