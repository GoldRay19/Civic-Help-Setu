export default [
  {
    path: 'public-bus-concession-pass-renewal-appeal-guide',
    title: 'Public bus concession pass renewal and rejection appeal guide',
    summary:
      'Operator- and jurisdiction-aware guide covering concession pass renewal steps, evidence checklists, rejection appeal routes, official sources with verification dates, and privacy-safe note drafting.',
    load: () =>
      import(
        '../../features/publicBusConcessionAppealGuide/PublicBusConcessionAppealGuide.jsx'
      ),
  },
];
