export default [
  {
    path: 'public-works-completion-dlp-explorer',
    title: 'Public Works Completion Certificate & Defect Liability Period Disclosure Explorer',
    summary:
      'Link public work orders, completion certificates, inspection records, defect-liability clauses, and post-completion maintenance handover records into a provenance-aware timeline — separating official contract facts, derived timelines, and community notes without inferring missing certificates or making legal determinations.',
    load: () =>
      import(
        '../../features/publicWorksCompletionDlpExplorer/PublicWorksCompletionDlpExplorer.jsx'
      ),
  },
];
