export default [
  {
    path: 'public-exam-certificate-correction-duplicate-planner',
    title: 'Public Examination Certificate Correction & Duplicate Issuance Planner',
    summary:
      'Privacy-safe, source-tracked citizen workflow for planning public examination certificate corrections (name, parent/guardian name, date of birth, category/photo mismatch) and duplicate issuance (lost, damaged, or provisional-to-original marksheets and passing certificates). Includes authority mapping, board/state jurisdiction variation, official-source provenance and freshness tracking, ambiguity holds with separation of duties, and strict separation between official guidance and unverified community reports.',
    load: () =>
      import(
        '../../features/publicExamCertificatePlanner/PublicExamCertificatePlanner.jsx'
      ),
  },
];
