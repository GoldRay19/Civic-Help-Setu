export default [
  {
    path: 'municipal-streetlight-outage-hazard-escalation',
    title: 'Municipal Streetlight Outage and Electrical Hazard Escalation',
    summary:
      'Location-based civic workflow for dark streets, repeated outages, exposed wiring, and hazardous poles — with jurisdiction-aware agency routing, public asset references, local duplicate grouping, adaptive evidence checklists, official portal links, and privacy-safe status tracking. Independent informational aid only — not a government service or live outage feed.',
    load: () =>
      import(
        '../../features/streetlightHazardEscalation/StreetlightHazardEscalation.jsx'
      ),
  },
];
