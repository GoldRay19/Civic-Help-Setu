import GuideWorkspace from '../components/issue-guides/GuideWorkspace';

const CONFIG = {
  "issue": 4800,
  "title": "Student Campus Bicycle and Shared Mobility Scheme Directory",
  "intro": "A practical directory framework for institution-run or publicly funded bicycle and shared-mobility support. Availability, eligibility, deposits and return conditions must come from a current institution or government source—not assumptions.",
  "steps": [
    "Identify the campus or institution and the office responsible for student transport, facilities, student welfare or an approved mobility programme.",
    "Ask whether the institution currently operates a bicycle loan, shared-cycle, subsidised purchase or other mobility programme. Do not treat a past announcement as proof that a scheme is active.",
    "Check the published eligibility conditions, eligible student groups, application window, allocation method and any priority criteria for the current academic year.",
    "Before accepting a cycle or pass, obtain the written terms for deposits, recurring charges, damage assessment, maintenance, loss, return date and deposit refund.",
    "Confirm the collection point, operating hours, permitted parking or docking areas, route restrictions and the contact for a damaged or unavailable bicycle.",
    "Review the institution's safety guidance, helmet expectations, traffic rules and any accessible alternative for students who cannot use a standard bicycle.",
    "Keep the allocation receipt and handover/return acknowledgement. Photographing a condition report is optional; avoid recording other students or their personal details.",
    "Report an unsafe vehicle, inaccessible facility, unfair charge or unresolved refund through the institution's published grievance channel and retain the reference."
  ],
  "topics": [
    "Institution and scheme availability",
    "Eligibility and allocation",
    "Deposit, charges and refund terms",
    "Maintenance and return conditions",
    "Safety and accessible alternatives",
    "Complaints and source verification"
  ]
};

export default function StudentCampusBicycleMobilityDirectory() {
  return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4800-v1" />;
}
