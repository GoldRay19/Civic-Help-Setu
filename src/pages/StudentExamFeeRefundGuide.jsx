import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4797,
  "title": "Student Examination Fee Refund and Duplicate Payment Claim Guide",
  "intro": "Prepare a claim for a cancelled examination, duplicate payment or failed payment debit. Eligibility and timing depend on the examination authority and institution.",
  "steps": [
    "Identify the examination authority and read the current refund or failed-payment notice.",
    "Classify the case as cancellation, duplicate debit, failed transaction or ineligible payment.",
    "Collect required receipts or masked transaction proof; never record card, UPI PIN, CVV or bank passwords.",
    "Ask the accounts or examination office for the prescribed form and submission channel.",
    "Submit through the official channel and retain the acknowledgement privately.",
    "If unresolved, follow the published institutional grievance and payment-provider escalation route."
  ],
  "topics": [
    "Cancelled examination",
    "Duplicate fee debit",
    "Failed payment / debit pending",
    "Refund evidence",
    "Institution escalation",
    "Payment-provider grievance"
  ]
};
export default function StudentExamFeeRefundGuide(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4797-v1"/>;}