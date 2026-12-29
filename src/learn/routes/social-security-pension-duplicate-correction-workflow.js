export default [
  {
    path: 'social-security-pension-duplicate-correction-workflow',
    title: 'Social Security Pension Duplicate Beneficiary & Data Correction Workflow',
    summary:
      'Independent, jurisdiction-aware workflow for reporting suspected duplicate pension records, correcting identity or bank/NPCI DBT details, resolving pension holds, and preparing privacy-safe escalations and appeals with official portal links, OTP safety warnings, and a local administrator data-maintenance console. Informational only — no government affiliation or live status integration.',
    load: () =>
      import(
        '../../features/socialSecurityPensionWorkflow/SocialSecurityPensionWorkflow.jsx'
      ),
  },
];
