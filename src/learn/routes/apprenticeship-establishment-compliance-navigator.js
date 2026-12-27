export default [
  {
    path: 'apprenticeship-establishment-compliance-navigator',
    title: 'Apprenticeship Establishment Compliance & Training Record Verification Navigator',
    summary:
      'Structured public guide for apprentices and establishments covering Trade, Graduate, and Technician pathways, published obligations, training records, scheme circular changes, employer compliance checklists, official grievance routes, and local-only acknowledgement tracking.',
    load: () =>
      import(
        '../../features/apprenticeshipEstablishmentNavigator/ApprenticeshipEstablishmentNavigator.jsx'
      ),
  },
];
