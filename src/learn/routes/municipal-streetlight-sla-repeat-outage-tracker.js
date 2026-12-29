export default [
  {
    path: 'municipal-streetlight-sla-repeat-outage-tracker',
    title: 'Municipal Streetlight Asset Failure, Repair SLA & Repeat-Outage Tracker',
    summary:
      'Location-based civic workflow for preparing streetlight failure, dark-stretch, and repeat-outage reports using public asset IDs. Identify the responsible authority, verify ward ownership, track masked acknowledgements, official-receipt deadlines, and closure evidence with dated official sources — no live government submission or reporter PII exposure.',
    load: () =>
      import(
        '../../features/municipalStreetlightSlaTracker/MunicipalStreetlightSlaTracker.jsx'
      ),
  },
];
