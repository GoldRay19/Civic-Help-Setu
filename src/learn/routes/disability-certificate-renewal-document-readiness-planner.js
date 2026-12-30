export default [
  {
    path: 'disability-certificate-renewal-document-readiness-planner',
    title: 'Disability Certificate Renewal & Document Readiness Planner',
    summary:
      'Accessible step-by-step preparation planner covering disability certificate renewal and correction pathways, required records, Medical Board appointment preparation, and verified official channels with source freshness notices and privacy safeguards.',
    load: () =>
      import(
        '../../features/disabilityCertificateRenewalReadinessPlanner/DisabilityCertificateRenewalReadinessPlanner.jsx'
      ),
  },
];
