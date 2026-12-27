export default [
  {
    path: 'public-university-research-ethics-guide',
    title: 'Public University Research Ethics Committee Submission & Amendment Guide',
    summary:
      'University-configurable guide to ethics committee submission stages, initial review, amendment, renewal and adverse-event reporting paths, document checklists, query responses, vulnerable-participant links, glossary, and local privacy-safe milestone tracking.',
    load: () =>
      import(
        '../../features/researchEthicsGuide/ResearchEthicsCommitteeGuide.jsx'
      ),
  },
];
