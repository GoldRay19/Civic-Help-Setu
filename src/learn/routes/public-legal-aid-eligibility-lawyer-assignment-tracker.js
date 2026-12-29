export default [
  {
    path: 'public-legal-aid-eligibility-lawyer-assignment-tracker',
    title: 'Public Legal Aid Eligibility, Lawyer Assignment and Follow-Up Tracker',
    summary:
      'Jurisdiction-aware civic workflow for central (NALSA/SCLSC), state (SLSA/HCLSC), district (DLSA/LADCS), and local (TLSC) legal aid pathways, Section 12 eligibility navigation, document preparation, local lawyer-assignment follow-up, source freshness, and safe escalation. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/publicLegalAidTracker/PublicLegalAidTracker.jsx'
      ),
  },
];
