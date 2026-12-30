export const DECISION_WORKFLOW = {
  "heading": "Maternity benefit case preparation",
  "issueTypes": [
    {
      "value": "statutory",
      "label": "Statutory benefit enquiry",
      "office": "Competent labour authority",
      "nextStep": "Confirm establishment coverage and the current statutory process."
    },
    {
      "value": "scheme",
      "label": "Scheme-specific benefit",
      "office": "State/UT scheme department",
      "nextStep": "Read the current scheme notice separately from statutory entitlements."
    },
    {
      "value": "employer",
      "label": "Employer communication or delay",
      "office": "Employer grievance channel",
      "nextStep": "Prepare a factual written enquiry and retain its acknowledgement."
    },
    {
      "value": "denial",
      "label": "Disputed or denied benefit",
      "office": "Labour inspectorate / competent authority",
      "nextStep": "Request the written reason and the official review route."
    },
    {
      "value": "records",
      "label": "Employment or benefit record correction",
      "office": "Record-owning department",
      "nextStep": "Confirm which authority maintains the affected record."
    },
    {
      "value": "retaliation",
      "label": "Workplace grievance",
      "office": "Competent labour authority",
      "nextStep": "Use a secure official channel and avoid public disclosure of worker identity."
    }
  ],
  "evidence": [
    "Current law or scheme notice URL",
    "Employment category and establishment type",
    "Relevant dates and non-sensitive timeline",
    "Employer or authority response reference",
    "Official grievance acknowledgement"
  ],
  "questions": [
    "Which law or scheme is being relied on?",
    "Does the establishment fall within its coverage?",
    "Which authority owns the record or grievance?",
    "What is the published review or appeal route?"
  ],
  "safety": [
    "Do not enter pregnancy details, medical records or diagnoses.",
    "Do not enter identity numbers, bank details or personal contact information.",
    "Do not assume a scheme replaces statutory rights."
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
