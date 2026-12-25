import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4798,
  "title": "Student College Caution Deposit and Hostel Deposit Refund Tracker",
  "intro": "Organise a request for return of refundable college, laboratory and hostel deposits. Conditions and deductions are institution-specific.",
  "steps": [
    "Locate the prospectus, fee receipt and deposit terms for the relevant academic year.",
    "Ask accounts which clearance steps apply to the course and residence.",
    "Check library, laboratory, hostel, department and equipment clearances.",
    "Request an itemised statement of proposed deductions and the supporting rule.",
    "Submit the refund request through the official channel and keep its acknowledgement.",
    "If delayed, use the institution's published grievance or affiliating authority route."
  ],
  "topics": [
    "College caution deposit",
    "Hostel security deposit",
    "Laboratory deposit",
    "Course completion clearance",
    "Withdrawal / cancellation",
    "Deduction review"
  ]
};
export default function StudentDepositRefundTracker(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4798-v1"/>;}