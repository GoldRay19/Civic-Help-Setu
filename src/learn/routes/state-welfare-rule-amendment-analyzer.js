export default [
  {
    path: 'state-welfare-rule-amendment-analyzer',
    title: 'State Welfare Scheme Rule Amendment Impact & Existing Applicant Transition Analyzer',
    summary:
      'Versioned rule comparison engine tracking state welfare scheme amendments, effective dates, cutoff grandfathering, transitional provisions, and pending vs. future applicant impacts with official source citations and conflict/stale alerts.',
    load: () =>
      import(
        '../../features/stateWelfareRuleAmendmentAnalyzer/StateWelfareRuleAmendmentAnalyzer.jsx'
      ),
  },
];
