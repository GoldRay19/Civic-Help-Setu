import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4799,
  "title": "Student State Transport Concession Pass Eligibility and Renewal Guide",
  "intro": "Check student fare concessions with the state transport authority and institution. Rules vary by operator, route and scheme.",
  "steps": [
    "Identify the transport operator for the student's route and state/UT.",
    "Confirm whether the operator offers a concession for the student's institution and programme.",
    "Ask the institution which enrolment certificate it issues and how long it remains valid.",
    "Check official notices for route restrictions, fare rules, pass duration and renewal dates.",
    "Prepare only requested document categories; do not store student IDs or payment credentials.",
    "Apply through the official channel and retain its acknowledgement."
  ],
  "topics": [
    "State transport corporation",
    "City bus operator",
    "Metro / suburban rail",
    "Institution certification",
    "Pass renewal",
    "Lost or damaged pass"
  ]
};
export default function StudentStateTransportConcessionGuide(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4799-v1"/>;}