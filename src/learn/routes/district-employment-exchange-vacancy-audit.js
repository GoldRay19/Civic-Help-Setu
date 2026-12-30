export default [
  {
    path: 'district-employment-exchange-vacancy-audit',
    title: 'District Employment Exchange Vacancy Notice & Employer Response Audit Trail',
    summary:
      'Public notice lifecycle tracker connecting district employment exchange vacancy publications, eligibility amendments, corrigenda, deadline changes, employer response disclosures, aggregate selection notices, and official response channels with version comparisons, source health monitoring, privacy-by-design redaction, and human editorial review.',
    load: () =>
      import(
        '../../features/districtEmploymentExchangeVacancyAudit/DistrictEmploymentExchangeVacancyAudit.jsx'
      ),
  },
];
