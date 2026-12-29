export default [
  {
    path: 'government-apprenticeship-contract-stipend-grievance-navigator',
    title: 'Government Apprenticeship Contract and Stipend Grievance Navigator',
    summary:
      'Independent, jurisdiction-aware workflow covering apprenticeship registration, contract verification, stipend discrepancies, training-provider complaints, and completion certification. Separates portal processes from employer obligations, links rules/fees/deadlines/authorities to official HTTPS sources with jurisdiction and last-verified dates, and provides both citizen and local-admin maintenance experiences.',
    load: () =>
      import(
        '../../features/governmentApprenticeshipGrievanceNavigator/GovernmentApprenticeshipGrievanceNavigator.jsx'
      ),
  },
];
