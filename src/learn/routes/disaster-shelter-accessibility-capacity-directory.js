export default [
  {
    path: 'disaster-shelter-accessibility-capacity-directory',
    title: 'Disaster Shelter Accessibility, Capacity and Essential-Service Directory',
    summary:
      'Jurisdiction-aware, privacy-minimized civic navigation workflow for disaster shelter accessibility, capacity definitions, essential services, official source freshness, document preparation, and safe escalation across central, state, district, and local bodies.',
    load: () =>
      import(
        '../../features/disasterShelterAccessibilityDirectory/DisasterShelterAccessibilityDirectory.jsx'
      ),
  },
];
