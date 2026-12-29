export default [
  {
    path: 'district-registrar-marriage-workflow',
    title: 'District Registrar Marriage Certificate Correction and Delayed Registration Workflow',
    summary:
      'State-aware guide for marriage registration, certificate retrieval, clerical error correction, delayed registration, and rejection escalation with official government sources, jurisdiction checks, last-verified dates, and privacy-safe local tracking.',
    load: () =>
      import(
        '../../features/districtRegistrarMarriageWorkflow/DistrictRegistrarMarriageWorkflow.jsx'
      ),
  },
];
