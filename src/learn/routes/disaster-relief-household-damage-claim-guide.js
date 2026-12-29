export default [
  {
    path: 'disaster-relief-household-damage-claim-guide',
    title: 'Disaster Relief Household Damage Assessment and Claim Guide',
    summary:
      'Multi-hazard, jurisdiction-aware workflow separating immediate emergency help from formal household damage claims, covering assessment visits, eligibility factors, evidence checklists, and appeal steps with official source provenance. Information only — not a government portal or guarantee of relief.',
    load: () =>
      import(
        '../../features/disasterHouseholdDamageClaimGuide/DisasterHouseholdDamageClaimGuide.jsx'
      ),
  },
];
