export const DECISION_WORKFLOW = {
  "heading": "Library membership and accessible resource review",
  "issueTypes": [
    {
      "value": "membership",
      "label": "Membership or renewal enquiry",
      "office": "Library branch / owning authority",
      "nextStep": "Confirm the current membership categories, fees and accepted documents."
    },
    {
      "value": "catalogue",
      "label": "Catalogue or title availability",
      "office": "Official library catalogue / branch",
      "nextStep": "Check the live public catalogue and ask the branch to confirm availability."
    },
    {
      "value": "accessibility",
      "label": "Accessible format or assistive service",
      "office": "Library accessibility contact",
      "nextStep": "Ask which formats are held or can be requested; do not assume availability."
    },
    {
      "value": "fees",
      "label": "Fee, deposit or borrowing rule",
      "office": "Library authority",
      "nextStep": "Use the dated fee and borrowing notice for the relevant membership category."
    },
    {
      "value": "branch",
      "label": "Branch opening or facility information",
      "office": "Branch manager / library system",
      "nextStep": "Check the current branch notice before travelling."
    },
    {
      "value": "correction",
      "label": "Catalogue or directory correction",
      "office": "Library system administrator",
      "nextStep": "Provide the public record URL and describe the discrepancy without reader data."
    }
  ],
  "evidence": [
    "Official library branch and authority name",
    "Membership or renewal notice URL",
    "Official catalogue or digital resource link",
    "Accessible format disclosure and source date",
    "Public complaint or correction acknowledgement"
  ],
  "questions": [
    "Which library authority manages the branch?",
    "Which membership category and notice apply?",
    "Is the catalogue entry confirmed by the library?",
    "Which accessible formats are actually available?"
  ],
  "safety": [
    "Do not collect reader names, membership numbers or borrowing history.",
    "Do not publish account-linked reading activity or access tokens.",
    "Do not claim a title or accessible format is available without a current official record."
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
