export default [
  {
    path: 'urban-property-tax-assessment-objection-rebate-guide',
    title: 'Urban Property Tax Assessment Objection and Rebate Guide',
    summary:
      'State- and municipality-aware guide for property assessment review, category correction, rebate discovery, payment reconciliation, and formal objection preparation with separate owner and authorised representative workflows.',
    load: () =>
      import(
        '../../features/urbanPropertyTaxAssessmentObjectionGuide/UrbanPropertyTaxGuide.jsx'
      ),
  },
];
