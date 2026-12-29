export default [
  {
    path: 'road-safety-blackspot-reporting-workflow',
    title: 'Road Safety Blackspot Reporting and Engineering Review Workflow',
    summary:
      'Capture recurring crash-risk locations offline, classify road-engineering defects, cluster duplicate reports transparently, route to competent road authorities (NHAI, State PWD, ULB, PMGSY, or DRSC), and track status history with official source provenance.',
    load: () =>
      import(
        '../../features/roadSafetyBlackspotWorkflow/RoadSafetyBlackspotWorkflow.jsx'
      ),
  },
];
