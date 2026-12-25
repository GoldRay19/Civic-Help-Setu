import GuideWorkspace from '../components/issue-guides/GuideWorkspace';

const CONFIG = {
  "issue": 4802,
  "title": "Student Coaching Assistance Attendance and Benefit Continuity Guide",
  "intro": "Track the attendance, assessment and continuation conditions attached to publicly funded coaching. Thresholds and exceptions vary by programme and notice, so this guide deliberately does not invent a universal percentage or benefit rule.",
  "steps": [
    "Identify the exact scheme, coaching provider, batch, academic year and benefit type from the current selection or enrolment communication.",
    "Locate the current official notice or signed programme instructions and record the attendance threshold, assessment conditions, reporting period and continuation rule exactly as published.",
    "Maintain a personal attendance log with class dates and factual reasons for any absence. Keep copies of notices and acknowledgements; do not upload sensitive medical records to this guide.",
    "Before an anticipated absence, timetable conflict or centre interruption, ask the designated programme contact how to notify the authority and what evidence is actually required.",
    "For illness or an emergency, follow the published exception process as soon as reasonably possible and retain the submission acknowledgement. Do not assume an exception is automatic.",
    "If attendance is recorded incorrectly, request a dated correction from the centre and preserve the response alongside your own records.",
    "Before the next benefit or continuation review, confirm whether attendance, assessments, course participation or renewal documents are outstanding under the current notice.",
    "If a benefit is paused or withdrawn, request the specific rule, calculation period and written decision, then use the stated review or grievance channel."
  ],
  "topics": [
    "Published attendance and assessment rules",
    "Personal attendance evidence",
    "Absence and illness exceptions",
    "Timetable and centre interruptions",
    "Benefit continuation and renewal",
    "Correction, review and grievance"
  ]
};

export default function StudentCoachingAttendanceContinuityGuide() {
  return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4802-v1" />;
}
