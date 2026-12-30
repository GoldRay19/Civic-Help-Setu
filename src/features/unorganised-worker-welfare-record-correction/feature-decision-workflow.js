export const DECISION_WORKFLOW = {
  "heading": "Worker welfare record correction decision workspace",
  "issueTypes": [
    {
      "value": "identity",
      "label": "Name or identity-record mismatch",
      "office": "Record-owning department",
      "nextStep": "Confirm the source record and accepted correction evidence."
    },
    {
      "value": "bank",
      "label": "Bank or payment detail correction",
      "office": "Verified scheme portal / bank channel",
      "nextStep": "Use only the official secure channel; never share account credentials."
    },
    {
      "value": "occupation",
      "label": "Occupation or work-category correction",
      "office": "Worker registration authority",
      "nextStep": "Check the available category list and correction procedure."
    },
    {
      "value": "contact",
      "label": "Contact detail correction",
      "office": "Record-owning department",
      "nextStep": "Confirm whether a self-service update or office visit is required."
    },
    {
      "value": "duplicate",
      "label": "Duplicate or inaccessible profile",
      "office": "Official portal help desk",
      "nextStep": "Ask how duplicate records are reconciled without creating another registration."
    },
    {
      "value": "benefit",
      "label": "Welfare benefit record escalation",
      "office": "Relevant welfare board / department",
      "nextStep": "Confirm the scheme owner and keep the acknowledgement reference private."
    }
  ],
  "evidence": [
    "Official record type and issuing department",
    "Public correction instruction URL",
    "Non-sensitive description of mismatch category",
    "Correction acknowledgement reference",
    "Date of attempted official correction"
  ],
  "questions": [
    "Which official record contains the mismatch?",
    "Which department maintains that record?",
    "What correction route and accepted alternatives are published?",
    "Has an official acknowledgement been issued?"
  ],
  "safety": [
    "Never enter Aadhaar, PAN, bank account numbers, UPI PINs, OTPs or document scans.",
    "Do not share personal worker identifiers with unofficial agents or public groups.",
    "This guide does not alter records or guarantee benefit continuity."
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
