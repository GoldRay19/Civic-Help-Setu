export default [
  {
    path: 'forest-rights-hearing-workspace',
    title: 'Forest Rights Claim Community Hearing & Decision Record Workspace',
    summary:
      'State-aware educational workspace explaining IFR (Form A), CR (Form B), and CFR (Form C) pathways, Gram Sabha and committee roles, rule-mapped checklists, adaptable meeting templates, acknowledgement requests, deficiency guidance, overlapping claims, and privacy-redacted offline exports.',
    load: () =>
      import(
        '../../features/forestRightsHearingWorkspace/ForestRightsHearingWorkspace.jsx'
      ),
  },
];
