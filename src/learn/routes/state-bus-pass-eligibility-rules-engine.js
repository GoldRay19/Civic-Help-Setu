export default [
  {
    path: 'state-bus-pass-eligibility-rules-engine',
    title: 'State Bus Pass Eligibility and Renewal Rules Engine',
    summary:
      'State and operator-aware navigator with versioned eligibility rules, document variants, operator exceptions, renewal planning, rejection and correction workflows, source freshness checks, and non-affiliation safeguards.',
    load: () =>
      import(
        '../../features/stateBusPassEligibilityRulesEngine/StateBusPassEligibilityRulesEngine.jsx'
      ),
  },
];
