export default [
  {
    path: 'public-event-crowd-safety-guide',
    title: 'Public Event Crowd Safety Permission and Complaint Guide',
    summary:
      'Jurisdiction-aware civic workflow for public event permissions, NDMA-aligned crowd and fire safety readiness, emergency access corridors, official .gov.in/.nic.in portal links, source freshness transparency, and safe complaint escalation. Independent informational guide only — not government-affiliated.',
    load: () =>
      import(
        '../../features/publicEventCrowdSafetyGuide/PublicEventCrowdSafetyGuide.jsx'
      ),
  },
];
