export default [
  {
    path: 'government-school-transfer-interstate-continuity',
    title: 'Government School Transfer & Inter-State Student Record Continuity',
    summary:
      'Jurisdiction-aware guidance across Central, State/UT, District/Block, and Local-Body school authorities with document preparation, status explanations, official-source freshness checks, and privacy-safe local drafts.',
    load: () =>
      import(
        '../../features/govtSchoolTransferContinuity/GovtSchoolTransferContinuity.jsx'
      ),
  },
];
