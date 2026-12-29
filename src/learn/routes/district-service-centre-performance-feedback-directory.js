export default [
  {
    path: 'district-service-centre-performance-feedback-directory',
    title: 'District Service Centre Performance and Citizen Feedback Directory',
    summary:
      'Verified official-source directory of authorised citizen service channels with supported services, published fee rules, accessibility disclosures, grievance pathways, provenance dates, correction drafts, and a privacy-safe local feedback log. Information only — no live queue status or official rating.',
    load: () =>
      import(
        '../../features/districtServiceCentreDirectory/DistrictServiceCentreDirectory.jsx'
      ),
  },
];
