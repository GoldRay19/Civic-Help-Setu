export const DECISION_WORKFLOW = {
  "heading": "School transport safety and jurisdiction decision review",
  "issueTypes": [
    {
      "value": "vehicle",
      "label": "Vehicle safety or equipment concern",
      "office": "Regional Transport Office / school authority",
      "nextStep": "Use the published safety route for immediate hazards; do not approach or inspect an unsafe vehicle."
    },
    {
      "value": "route",
      "label": "Route or pickup safety issue",
      "office": "School transport coordinator / traffic authority",
      "nextStep": "Describe the public route concern without identifying a child's home or schedule."
    },
    {
      "value": "operator",
      "label": "Transport operator or contract query",
      "office": "School management / education authority",
      "nextStep": "Confirm whether the transport is school-operated, contracted or publicly provided."
    },
    {
      "value": "compliance",
      "label": "Permit or inspection information",
      "office": "Regional Transport Office",
      "nextStep": "Check current State/UT rules and the competent inspection authority."
    },
    {
      "value": "accessibility",
      "label": "Accessibility or boarding assistance",
      "office": "School authority / transport operator",
      "nextStep": "Ask for confirmed accessible boarding arrangements and assistance."
    },
    {
      "value": "complaint",
      "label": "Unresolved transport grievance",
      "office": "School authority / transport department",
      "nextStep": "Retain the official acknowledgement and confirm the escalation channel."
    }
  ],
  "evidence": [
    "School type and broad locality",
    "Vehicle category and public identifier only if necessary",
    "Date and factual description of the concern",
    "Official transport circular or rule URL",
    "Complaint acknowledgement or inspection reference"
  ],
  "questions": [
    "Is transport school-operated, contracted or publicly provided?",
    "Which State/UT circular and vehicle category apply?",
    "Is the issue an immediate hazard or a routine query?",
    "Which authority is responsible for inspection or complaint review?"
  ],
  "safety": [
    "Do not enter children's names, photographs, school IDs, home addresses or daily travel schedules.",
    "Do not publish driver personal contact details or unverified allegations.",
    "This navigator does not certify a vehicle or replace an official inspection."
  ]
};

export function selectWorkflowRoute(issueType) {
  return DECISION_WORKFLOW.issueTypes.find((item) => item.value === issueType) || DECISION_WORKFLOW.issueTypes[0];
}

export function assessWorkflowCase(input = {}) {
  const missing = [];
  if (!String(input.locality || '').trim()) missing.push('General locality or service context');
  if (!String(input.issueType || '').trim()) missing.push('Concern type');
  if (!String(input.notes || '').trim()) missing.push('A short factual description');
  return { ready: missing.length === 0, missing, route: selectWorkflowRoute(input.issueType), questions: DECISION_WORKFLOW.questions, safety: DECISION_WORKFLOW.safety };
}

export function buildWorkflowNote(input = {}) {
  const safe = (value) => String(value || '').trim().replace(/[<>]/g, '').slice(0, 500);
  const route = selectWorkflowRoute(input.issueType);
  return [DECISION_WORKFLOW.heading,'','Locality / context: ' + (safe(input.locality) || 'To be confirmed'),'Concern: ' + (route?.label || 'Not selected'),'Suggested first contact: ' + (route?.office || 'Confirm locally'),'Suggested next step: ' + (route?.nextStep || 'Check the current official process.'),'Date: ' + (safe(input.observedDate) || 'Not recorded'),'','Factual description: ' + (safe(input.notes) || 'Not supplied'),'','Questions to confirm:',...DECISION_WORKFLOW.questions.map((item) => '- ' + item),'','This is a preparation note, not an official complaint, legal determination or confirmation of service availability.'].join('\\n');
}
