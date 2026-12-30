/**
 * @file emergency-migrant-worker-shelter-wage-travel-navigator.js
 * @description Auto-discovered Learn route entry for Issue #8099.
 */

export default [
  {
    path: 'emergency-migrant-worker-shelter-wage-travel-navigator',
    title: 'Emergency Migrant-Worker Shelter, Wage Support & Return-Travel Navigator (#8099)',
    summary:
      'Multilingual navigator for verified state and district labour department contacts, temporary shelters, free legal aid (15100), wage grievance pathways, and official transport advisories (139/1077). Explains document alternatives when unavailable, collects zero identity documents or worker lists, and clearly separates confirmed services from unverified submissions.',
    load: () =>
      import(
        '../../features/emergencyMigrantSupportNavigator/EmergencyMigrantSupportNavigator.jsx'
      ),
  },
];
