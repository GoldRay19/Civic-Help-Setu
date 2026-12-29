export default [{
  path: 'pds-portability-entitlement-dispute-assistant',
  title: 'Public Distribution System Portability and Ration Entitlement Dispute Assistant',
  summary: 'Find state and district food-supply guidance for ration corrections, household changes, portability failures and grievances.',
  load: () => import('../../features/pdsEntitlementDispute/Workspace.jsx'),
}];
