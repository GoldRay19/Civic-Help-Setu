import GuideWorkspace from '../components/issue-guides/GuideWorkspace';

const CONFIG = {
  "issue": 4801,
  "title": "Student Competitive Exam Fee Reimbursement Scheme Finder",
  "intro": "Compare possible public exam-fee support routes without treating waivers, reimbursements and direct payments as the same benefit. Scheme availability and eligibility must be confirmed from the current official notice for the student's jurisdiction and examination.",
  "steps": [
    "Write down the exact competitive examination, conducting body, application year and fee head shown in the official exam notification.",
    "Search the responsible state, central or institutional welfare department for a current fee-support notice. Record the scheme name, jurisdiction, publication date and academic or financial year.",
    "Classify the support correctly: an upfront fee waiver, reimbursement after payment, direct payment to an examination body and a general scholarship are different arrangements.",
    "Compare the notice's covered examinations, applicant category, domicile or institution conditions, income or academic criteria and any exclusions. Mark missing conditions as unknown rather than assuming eligibility.",
    "Check whether the notice requires prior approval before paying the exam fee. Never assume a paid fee can be reimbursed later unless the current rule explicitly says so.",
    "Prepare only the listed evidence, such as the exam application acknowledgement or fee receipt, and submit through the official portal or office named in the notice.",
    "Record the submission acknowledgement and use the authority's published channel to ask about a claim or correction. Do not infer claim status from an exam portal payment status.",
    "If no current notice can be found, treat the scheme as unverified and contact the relevant department or institution before relying on reimbursement."
  ],
  "topics": [
    "Exam and application year",
    "Central, state and institutional schemes",
    "Waiver versus reimbursement versus direct payment",
    "Eligibility and covered examinations",
    "Prior approval and required evidence",
    "Claim acknowledgement and follow-up"
  ]
};

export default function StudentCompetitiveExamFeeReimbursementFinder() {
  return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4801-v1" />;
}
