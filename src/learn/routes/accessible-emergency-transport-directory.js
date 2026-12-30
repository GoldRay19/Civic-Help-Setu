export default [
  {
    path: 'accessible-emergency-transport-directory',
    title: 'Accessible Emergency Transport & Evacuation Assistance Directory',
    summary:
      'Officially sourced, privacy-safe directory framework covering wheelchair access, communication support, text-first alternatives, language coverage, and a minimal request-preparation checklist during emergencies (no dispatch implied).',
    load: () =>
      import(
        '../../features/accessibleEmergencyTransportDirectory/AccessibleEmergencyTransportDirectory.jsx'
      ),
  },
];
