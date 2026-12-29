export default [
  {
    path: 'beneficiary-data-correction-identity-mismatch-hub',
    title: 'Government Scheme Beneficiary Data Correction and Identity Mismatch Hub',
    summary:
      'Cross-scheme, jurisdiction-aware workflow for resolving name, date-of-birth, address, and bank/NPCI DBT mismatches with authoritative agency mapping, official portal links, document checklists, credential-safety warnings, follow-up steps, and verification dates. Information only — no government affiliation or live status integration.',
    load: () =>
      import(
        '../../features/beneficiaryDataCorrectionHub/BeneficiaryDataCorrectionHub.jsx'
      ),
  },
];
