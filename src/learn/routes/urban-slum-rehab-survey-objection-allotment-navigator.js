export default [
  {
    path: 'urban-slum-rehab-survey-objection-allotment-navigator',
    title: 'Urban Slum Rehabilitation Survey, Objection & Allotment Record Navigator',
    summary:
      'Step-by-step reference for rehabilitation surveys, eligibility records, draft lists, objection windows, allotment communications, versioned notices, document checklists, and ward-wise official government links — clearly distinguishing verified rules from local updates and private user notes.',
    load: () =>
      import(
        '../../features/urbanSlumRehabNavigator/UrbanSlumRehabNavigator.jsx'
      ),
  },
];
