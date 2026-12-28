export default [
  {
    path: 'anganwadi-service-access-nutrition-grievance-guide',
    title: 'Anganwadi Service Access and Nutrition Entitlement Grievance Guide',
    summary:
      'Location-aware civic workflow for Anganwadi centre access, Saksham Anganwadi & Poshan 2.0 / NFSA Schedule II nutrition entitlements, missed THR/HCM services (including NFSA Section 8 Food Security Allowance checks), Poshan Tracker record corrections, and tiered ICDS / NFSA escalation — protecting child and family privacy and distinguishing statutory entitlement from live availability.',
    load: () =>
      import(
        '../../features/anganwadiServiceNutritionGuide/AnganwadiServiceNutritionGuide.jsx'
      ),
  },
];
