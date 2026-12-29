export default [
  {
    path: 'noise-pollution-permission-complaint-navigator',
    title: 'Noise Pollution Permission and Time-Window Complaint Navigator',
    summary:
      'Location- and event-aware civic guide for loudspeaker, construction, and recurring noise complaints, written permission checks, Rules 2000/2017 ambient limits, evidence checklists, source freshness, and safe escalation. Independent informational guide only — not a government portal or live status tracker.',
    load: () =>
      import(
        '../../features/noisePollutionComplaintNavigator/NoisePollutionComplaintNavigator.jsx'
      ),
  },
];
