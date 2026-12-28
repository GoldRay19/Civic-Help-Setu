export default [
  {
    path: 'cremation-burial-transparency-directory',
    title: 'Cremation and Burial Ground Service Transparency Directory',
    summary:
      'Source-linked civic directory covering local-body ownership, published fee verification status, accessibility transparency, jurisdiction-aware complaint routing, adaptive evidence checklists, consent-gated local follow-up logs, and unsent correction report drafts. Independent informational platform only — no government affiliation or live status feed.',
    load: () =>
      import(
        '../../features/cremationBurialTransparencyDirectory/CremationBurialTransparencyDirectory.jsx'
      ),
  },
];
