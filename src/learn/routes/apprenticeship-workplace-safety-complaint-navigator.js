export default [
  {
    path: 'apprenticeship-workplace-safety-complaint-navigator',
    title: 'Apprenticeship Workplace Safety Complaint & Authority Navigator',
    summary:
      'Governed multi-authority workflow for apprenticeship workplace safety triage, Central/State/sector authority relationships (RDSDE, State Adviser, BOAT/BOPT, DISH, DGMS, SHe-Box, ESIC, CPGRAMS), source provenance dates, freshness/uncertainty states, reviewer ambiguity triage, version history, and privacy-by-design. Informational guidance only — not an official government submission or decision.',
    load: () =>
      import(
        '../../features/apprenticeshipWorkplaceSafetyNavigator/ApprenticeshipWorkplaceSafetyNavigator.jsx'
      ),
  },
];
