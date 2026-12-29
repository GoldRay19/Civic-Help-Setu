export default [
  {
    path: 'government-recruitment-application-correction-document-verification-planner',
    title: 'Government Recruitment Application Correction and Document Verification Planner',
    summary:
      'Jurisdiction-aware guided workflow covering central, state, district, and local-body authorities for government recruitment application corrections and document verification (DV). Displays official links, source freshness, rule versions, tailored offline document checklists, process stages, status explanations, and safe escalation options with strict data minimization. Information and navigation aid only — not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/govtRecruitmentCorrectionDvPlanner/GovtRecruitmentCorrectionDvPlanner.jsx'
      ),
  },
];
