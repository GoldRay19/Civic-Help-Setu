export const DECISION_WORKFLOW = {
  "heading": "Labour complaint jurisdiction and escalation review",
  "issueTypes": [
    {
      "value": "wage",
      "label": "Wage or payment concern",
      "office": "Competent labour authority / conciliation officer",
      "nextStep": "Check the applicable wage rule and establishment jurisdiction."
    },
    {
      "value": "safety",
      "label": "Workplace safety concern",
      "office": "Inspectorate or designated safety authority",
      "nextStep": "Use the official urgent safety route where there is immediate danger."
    },
    {
      "value": "conditions",
      "label": "Working conditions concern",
      "office": "State or central labour authority",
      "nextStep": "Confirm whether the establishment is in the State or central sphere."
    },
    {
      "value": "registration",
      "label": "Establishment registration or compliance",
      "office": "Record-owning labour department",
      "nextStep": "Identify the department responsible for the specific registration."
    },
    {
      "value": "conciliation",
      "label": "Conciliation or dispute support",
      "office": "Conciliation officer / labour department",
      "nextStep": "Check whether conciliation is the appropriate first formal process."
    },
    {
      "value": "jurisdiction",
      "label": "Jurisdiction clarification",
      "office": "State Labour Department / Chief Labour Commissioner",
      "nextStep": "Ask the receiving office to confirm or refer the matter."
    }
  ],
  "evidence": [
    "State/UT and broad work location",
    "Sector and establishment type",
    "Date and factual description of concern",
    "Relevant public rule or authority source",
    "Official complaint or conciliation reference"
  ],
  "questions": [
    "Is the matter about wages, safety, conditions or registration?",
    "Where is the affected establishment located?",
    "Is the establishment in the State or central sphere?",
    "Is an information request, conciliation or formal complaint appropriate?"
  ],
  "safety": [
    "Do not publish worker names, payroll records or identity numbers.",
    "Do not enter passwords, OTPs or employer portal credentials.",
    "This mapper does not initiate an inspection or determine a legal violation."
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
