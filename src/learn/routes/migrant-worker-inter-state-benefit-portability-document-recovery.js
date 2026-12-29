export default [
  {
    path: 'migrant-worker-inter-state-benefit-portability-document-recovery',
    title: 'Migrant Worker Inter-State Benefit Portability and Document Recovery',
    summary:
      'Jurisdiction-aware civic guide covering central, state (origin and destination), district, and local-body pathways for inter-state benefit portability (ONORC, e-Shram, EPFO, ESIC, PM-JAY, BOCW, pensions) and lost/damaged/mismatched document recovery (UIDAI, DigiLocker, PDS, ECI, Parivahan, CRS), with source freshness, privacy protection, and safe escalation. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/migrantBenefitPortabilityRecovery/MigrantBenefitPortabilityRecoveryGuide.jsx'
      ),
  },
];
