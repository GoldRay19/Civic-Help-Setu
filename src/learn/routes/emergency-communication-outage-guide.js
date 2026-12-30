export default [
  {
    path: 'emergency-communication-outage-guide',
    title: 'Emergency Communication Outage & Alternate Channel Guide',
    summary:
      'District-level, text-first guide to official communication outage notices and alternate public information channels (radio, government websites, control rooms, and notice locations) with source URLs, timestamps, offline contact cards, conflict/stale warnings, and maintainer verification controls.',
    load: () =>
      import(
        '../../features/emergencyCommunicationOutageGuide/EmergencyCommunicationOutageGuide.jsx'
      ),
  },
];
