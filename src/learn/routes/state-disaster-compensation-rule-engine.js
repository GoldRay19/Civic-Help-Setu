export default [
  {
    path: 'state-disaster-compensation-rule-engine',
    title: 'State Disaster Compensation Rule Version & Appeal Route Comparison Engine',
    summary:
      'Versioned reference engine linking official disaster compensation orders, covered loss categories, evidence requirements, effective dates, and appeal routes with provenance, conflict/stale states, editorial review, and exportable evidence bundles.',
    load: () =>
      import(
        '../../features/stateDisasterCompensationRuleEngine/StateDisasterCompensationRuleEngine.jsx'
      ),
  },
];
