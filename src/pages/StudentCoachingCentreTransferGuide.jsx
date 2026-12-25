import GuideWorkspace from '../components/issue-guides/GuideWorkspace';

const CONFIG = {
  "issue": 4803,
  "title": "Student Government Coaching Centre Batch Transfer and Centre Change Guide",
  "intro": "Prepare a documented request to change a public coaching centre, batch or subject. Availability, transfer authority and continued support depend on the current programme notice and the receiving centre; this guide does not assume approval.",
  "steps": [
    "Identify the exact public coaching programme, academic year, current centre and proposed receiving centre. Keep the programme name exactly as shown on your selection or enrolment record.",
    "Read the current programme notice and centre instructions for transfer eligibility, permitted reasons, timelines and the office authorised to decide. Do not rely on another programme's rules.",
    "Ask the current centre and proposed centre to confirm seat or batch availability in writing. A verbal indication is not an approval or a reserved seat.",
    "Prepare a concise request stating the requested change and a factual reason. Attach only documents the programme authority specifically requires; avoid sharing unnecessary identity or medical records.",
    "Submit the request through the published programme channel and retain the dated acknowledgement or reference number. Do not stop attending the current centre until written instructions say to do so.",
    "Request written confirmation of the effective date, new timetable, attendance-record transfer and any effect on coaching support or benefits before moving.",
    "If the request is delayed or refused, ask for the applicable rule and written reason, then use the programme's published grievance or escalation route.",
    "Recheck the current notice and source dates before acting. If transfer rules or the responsible authority are not published, contact the programme office directly."
  ],
  "topics": [
    "Programme and academic-year identification",
    "Current and receiving centre",
    "Seat and batch availability",
    "Transfer eligibility and approval authority",
    "Attendance and benefit continuity",
    "Written acknowledgement and grievance route"
  ]
};

export default function StudentCoachingCentreTransferGuide() {
  return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4803-v1" />;
}
