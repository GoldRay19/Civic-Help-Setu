export default [
  {
    path: 'municipal-building-plan-approval-notice-explorer',
    title: 'Public Municipal Building Plan Approval Notice & Revision History Explorer',
    summary:
      'Explore public municipal building plan approval notices, revised plans, renewals, inspection summaries, and authority-issued conditions where publication is permitted — keeping superseded notices visible with source provenance and non-determination boundaries.',
    load: () =>
      import(
        '../../features/municipalBuildingPlanHistoryExplorer/MunicipalBuildingPlanExplorer.jsx'
      ),
  },
];
