export default [
  {
    path: 'weights-and-measures-verification-guide',
    title: 'Public Weights and Measures Verification Camp Schedule & Certificate Lookup Guide',
    summary:
      'State-aware Legal Metrology guide indexing verification camp schedule examples with change/cancellation history, instrument classes, fee and validity review metadata, print-ready trader checklists, gated official certificate reference lookup, authorized officer checks, and privacy-screened consumer short-measure reporting.',
    load: () =>
      import('../../features/weightsAndMeasuresGuide/WeightsAndMeasuresGuide.jsx'),
  },
];
