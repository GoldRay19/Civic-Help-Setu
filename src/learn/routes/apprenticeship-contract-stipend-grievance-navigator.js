export default [
  {
    path: 'apprenticeship-contract-stipend-grievance-navigator',
    title: 'Apprenticeship Contract, Stipend and Training-Grievance Navigator',
    summary:
      'Distinguish registered statutory apprentices from regular employees and unregistered workplace trainees; verify official portals, current Rule 11–13 & G.S.R. 610(E) stipend/training rules; and prepare a discrepancy checklist and escalation brief.',
    load: () => import('../../features/apprenticeshipNavigator/ApprenticeshipNavigator.jsx'),
  },
];
