export default [
  {
    path: 'industrial-hazardous-waste-explorer',
    title: 'Industrial Hazardous-Waste Authorization and Annual-Return Disclosure Explorer',
    summary:
      'Locate published Form 2 hazardous-waste authorizations, Form 4 annual returns, and SPCB/CPCB regulatory contact points with source dates and jurisdiction filters; review official rules and terminology; distinguish disclosed paper records from on-site compliance; and prepare correction or broken-link reports.',
    load: () =>
      import(
        '../../features/hazardousWasteDisclosureExplorer/HazardousWasteDisclosureExplorer.jsx'
      ),
  },
];
