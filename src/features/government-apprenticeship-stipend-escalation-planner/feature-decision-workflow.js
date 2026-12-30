export const DECISION_WORKFLOW = {
  "heading": "Apprenticeship stipend delay and escalation review",
  "issueTypes": [
    {
      "value": "delay",
      "label": "Delayed stipend payment",
      "office": "Training establishment / apprenticeship adviser",
      "nextStep": "Confirm the relevant month, attendance record and current payment notice."
    },
    {
      "value": "partial",
      "label": "Partial stipend payment",
      "office": "Training authority / establishment accounts office",
      "nextStep": "Ask for the official calculation and any published deductions."
    },
    {
      "value": "attendance",
      "label": "Attendance or record mismatch",
      "office": "Training establishment supervisor",
      "nextStep": "Request the attendance record and correction process."
    },
    {
      "value": "contract",
      "label": "Apprenticeship contract query",
      "office": "Apprenticeship adviser / contract authority",
      "nextStep": "Check the registered contract and applicable current stipend rule."
    },
    {
      "value": "employer",
      "label": "Employer or establishment escalation",
      "office": "Apprenticeship adviser / designated authority",
      "nextStep": "Retain the written employer response and request an official review route."
    },
    {
      "value": "portal",
      "label": "Portal or payment status issue",
      "office": "Official apprenticeship portal help desk",
      "nextStep": "Use the official portal support route and avoid sharing login credentials."
    }
  ],
  "evidence": [
    "Apprenticeship programme and establishment type",
    "Contract or registration reference kept privately",
    "Relevant stipend month and attendance period",
    "Current official stipend notification URL",
    "Employer or authority response"
  ],
  "questions": [
    "Which apprenticeship system and contract apply?",
    "Which stipend period is affected?",
    "Has attendance been confirmed by the establishment?",
    "What official review or escalation route is published?"
  ],
  "safety": [
    "Do not enter bank account numbers, UPI identifiers, passwords or OTPs.",
    "Do not publish apprentice identity or unverified employer allegations.",
    "This planner does not calculate legal dues or guarantee payment."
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
