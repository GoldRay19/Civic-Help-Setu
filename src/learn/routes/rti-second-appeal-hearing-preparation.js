export default [
  {
    path: 'rti-second-appeal-hearing-preparation',
    title: 'RTI Information Commission Second Appeal and Hearing Preparation',
    summary:
      'Jurisdiction-aware civic workflow for central, state, district, and local-body RTI second appeals (Section 19(3)), complaints (Section 18), document bundles, hearing preparation, source freshness, and safe escalation. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/rtiSecondAppealHearingPrep/RtiSecondAppealHearingPrep.jsx'
      ),
  },
];
