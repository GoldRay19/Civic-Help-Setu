import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4794,
  "title": "Student Education Loan Interest Subsidy Application Readiness Checker",
  "intro": "Prepare to verify whether an education-loan interest subsidy scheme may apply. The scheme authority and lender must confirm eligibility; this tool does not recommend loans or decide eligibility.",
  "steps": [
    "Identify the exact central or state interest-subsidy scheme and current guidelines.",
    "Check whether the lending institution participates for the relevant loan category.",
    "Verify course, institution, admission and income conditions against the official scheme text.",
    "Understand moratorium and interest rules from the scheme and lender documents.",
    "Ask the lender which application route and evidence are required; do not enter account numbers or credentials here.",
    "Obtain written submission confirmation and ask the lender or scheme nodal office about unresolved cases."
  ],
  "topics": [
    "Scheme identification",
    "Participating lender",
    "Course and institution conditions",
    "Income evidence",
    "Moratorium and interest",
    "Claim channel and follow-up"
  ]
};
export default function EducationLoanInterestSubsidyChecker(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4794-v1"/>;}