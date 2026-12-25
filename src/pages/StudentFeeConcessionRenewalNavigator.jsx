import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4795,
  "title": "Student Fee Concession and Freeship Certificate Renewal Navigator",
  "intro": "Organise renewal of a state or institution fee concession/freeship. Certificate validity, covered fee heads and renewal evidence differ by scheme and academic year.",
  "steps": [
    "Identify the exact concession/freeship scheme and administering authority.",
    "Check the current academic-year notice for renewal dates and continuing eligibility.",
    "Confirm certificate validity and whether a fresh issue or renewal is required.",
    "Ask the institution which fee heads are covered and how the concession appears in the fee ledger.",
    "Submit renewal through the official scheme or institution channel and keep the acknowledgement.",
    "If the concession is missing from the ledger, request an explanation and use the official grievance route."
  ],
  "topics": [
    "Scheme and jurisdiction",
    "Certificate validity",
    "Academic-year renewal",
    "Fee heads covered",
    "Institution fee ledger",
    "Correction and grievance"
  ]
};
export default function StudentFeeConcessionRenewalNavigator(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4795-v1"/>;}