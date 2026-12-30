export const DECISION_WORKFLOW = {
  "heading": "School meal quality and supplier grievance triage",
  "issueTypes": [
    {
      "value": "quality",
      "label": "Meal quality concern",
      "office": "School head / meal committee",
      "nextStep": "Record the date and observable facts; avoid identifying children."
    },
    {
      "value": "supply",
      "label": "Meal supply interruption",
      "office": "School head / block education office",
      "nextStep": "Confirm the affected service date and the official supply reporting route."
    },
    {
      "value": "hygiene",
      "label": "Food hygiene or safety observation",
      "office": "School authority / competent food safety office",
      "nextStep": "Use the immediate school safety process and report through the designated authority."
    },
    {
      "value": "exclusion",
      "label": "Exclusion from meal service",
      "office": "School head / district education office",
      "nextStep": "Describe the service issue without naming or identifying a child."
    },
    {
      "value": "supplier",
      "label": "Supplier or delivery issue",
      "office": "School meal committee / district nodal office",
      "nextStep": "Check whether supplier details are publicly disclosed before making an attribution."
    },
    {
      "value": "escalation",
      "label": "Unresolved complaint or response",
      "office": "Block / district education authority",
      "nextStep": "Retain the acknowledgement and follow the current published escalation process."
    }
  ],
  "evidence": [
    "School public name and broad locality",
    "Meal service date and non-identifying description",
    "Official menu or programme notice URL",
    "Supplier notice only if publicly disclosed",
    "Complaint acknowledgement and authority response"
  ],
  "questions": [
    "Which school meal programme and authority apply?",
    "Is the concern about quality, supply, hygiene or access?",
    "What facts were directly observed and on which date?",
    "Which official school or district channel has acknowledged it?"
  ],
  "safety": [
    "Never enter children's names, photographs, class details or health information.",
    "Do not publish unverified accusations about a supplier or school employee.",
    "Do not state escalation deadlines unless the authority publishes them."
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
