export const DECISION_WORKFLOW = {
  "heading": "Public sports facility booking and maintenance triage",
  "issueTypes": [
    {
      "value": "booking",
      "label": "Booking or reservation enquiry",
      "office": "Facility operator / official booking office",
      "nextStep": "Confirm booking windows and availability from the official booking system."
    },
    {
      "value": "fee",
      "label": "Published fee or deposit query",
      "office": "Facility owner / sports department",
      "nextStep": "Check the dated approved fee schedule and applicable user category."
    },
    {
      "value": "safety",
      "label": "Facility safety or equipment defect",
      "office": "Facility manager / local authority",
      "nextStep": "Report immediate hazards to facility staff and avoid using unsafe equipment."
    },
    {
      "value": "access",
      "label": "Accessibility or inclusive access issue",
      "office": "Facility manager / designated accessibility office",
      "nextStep": "Ask for confirmed access arrangements and reasonable assistance."
    },
    {
      "value": "closure",
      "label": "Closure or maintenance notice",
      "office": "Facility operator / sports department",
      "nextStep": "Check whether a later reopening or revised schedule notice exists."
    },
    {
      "value": "complaint",
      "label": "Maintenance or service complaint",
      "office": "Facility manager / municipal or sports authority",
      "nextStep": "Record the public facility area and observation date."
    }
  ],
  "evidence": [
    "Facility name, type and public locality",
    "Official booking or facility notice URL",
    "Published fee schedule and effective date",
    "Accessibility disclosure from the operator",
    "Maintenance complaint acknowledgement"
  ],
  "questions": [
    "Who owns or manages the facility?",
    "Which official booking route applies?",
    "Is the fee schedule current and dated?",
    "Is the facility status confirmed by the operator?"
  ],
  "safety": [
    "Do not collect children's names, school details or participant health information.",
    "Do not show live availability without an official current booking source.",
    "Do not publish staff personal contact details or private booking data."
  ]
};

export function selectWorkflowRoute(issueType) {
  return DECISION_WORKFLOW.issueTypes.find((item) => item.value === issueType) || DECISION_WORKFLOW.issueTypes[0];
}

export function assessWorkflowCase(input = {}) {
  const missing = [];
  if (!String(input.locality || '').trim()) missing.push('General locality or establishment context');
  if (!String(input.issueType || '').trim()) missing.push('Concern type');
  if (!String(input.notes || '').trim()) missing.push('A short factual description');
  const route = selectWorkflowRoute(input.issueType);
  return { ready: missing.length === 0, missing, route, questions: DECISION_WORKFLOW.questions, safety: DECISION_WORKFLOW.safety };
}

export function buildWorkflowNote(input = {}) {
  const safe = (value) => String(value || '').trim().replace(/[<>]/g, '').slice(0, 500);
  const route = selectWorkflowRoute(input.issueType);
  return [DECISION_WORKFLOW.heading,'','Locality / context: ' + (safe(input.locality) || 'To be confirmed'),'Concern: ' + (route?.label || 'Not selected'),'Suggested first contact: ' + (route?.office || 'Confirm locally'),'Suggested next step: ' + (route?.nextStep || 'Check the current official process.'),'Date: ' + (safe(input.observedDate) || 'Not recorded'),'','Factual description: ' + (safe(input.notes) || 'Not supplied'),'','Questions to confirm:',...DECISION_WORKFLOW.questions.map((item) => '- ' + item),'','This is a preparation note, not an official complaint, eligibility decision or legal finding.'].join('\\n');
}
