export default [
  {
    path: 'public-housing-allotment-waiting-list-explorer',
    title: 'Public Housing Allotment Waiting List, Draw Result & Refund Reconciliation Explorer',
    summary:
      'Explore published waiting lists, draw outcomes, refund reconciliation guidance, and grievance escalation for public housing schemes. Organize authoritative sources, track process stages, separate official records from community observations and private notes, prepare factual enquiries, and export printable checklists.',
    load: () => import('../../features/6459-public-housing-allotment-waiting-list-explorer/Workspace.jsx'),
  },
];