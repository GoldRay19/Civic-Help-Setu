export default [
  {
    path: 'state-public-housing-tracker',
    title: 'State Public Housing Allotment Waiting List & Grievance Transparency Tracker',
    summary:
      'Organize official state housing portal sources with freshness warnings, distinguish public records from community observations and private notes, review process stages and document dependencies, prepare privacy-safe enquiries, and export printable checklists.',
    load: () => import('../../features/statePublicHousingTracker/StatePublicHousingTracker.jsx'),
  },
];
