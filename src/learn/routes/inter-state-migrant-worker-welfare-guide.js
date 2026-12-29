export default [
  {
    path: 'inter-state-migrant-worker-welfare-guide',
    title: 'Inter-State Migrant Worker Welfare and Registration Guide',
    summary:
      'Compare origin and destination state rules for e-Shram registration, ONORC ration portability, construction/unorganised welfare boards, grievance channels, and emergency helplines with official sources and verification dates.',
    load: () =>
      import(
        '../../features/interStateMigrantWelfareGuide/InterStateMigrantWelfareGuide.jsx'
      ),
  },
];
