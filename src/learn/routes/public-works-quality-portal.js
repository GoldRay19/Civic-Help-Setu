export default [
  {
    path: 'public-works-quality-portal',
    title: 'Public Works Quality Test Report & Defect Rectification Portal',
    summary:
      'Index disclosed public works quality test reports, independent inspection observations, defect rectification notices, amendment histories, absent test periods, and civil engineering glossary terms — with downloadable tables and factual information request drafts.',
    load: () => import('../../features/publicWorksQualityPortal/PublicWorksQualityPortal.jsx'),
  },
];
