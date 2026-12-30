export const DECISION_WORKFLOW = {
  "heading": "Government hostel admission and resident grievance review",
  "issueTypes": [
    {
      "value": "admission",
      "label": "New admission notice",
      "office": "Hostel-owning department / district officer",
      "nextStep": "Check the current prospectus, beneficiary category and application window."
    },
    {
      "value": "renewal",
      "label": "Renewal or continuation",
      "office": "Hostel warden / owning department",
      "nextStep": "Confirm renewal rules and document alternatives from the current notice."
    },
    {
      "value": "waiting",
      "label": "Waiting-list or selection query",
      "office": "Admission authority",
      "nextStep": "Distinguish provisional list, scrutiny, priority and final allotment."
    },
    {
      "value": "fee",
      "label": "Fee or deposit clarification",
      "office": "Hostel-owning department",
      "nextStep": "Use the current published fee schedule and effective date."
    },
    {
      "value": "resident",
      "label": "Resident grievance",
      "office": "Warden / district welfare officer",
      "nextStep": "Use the published resident complaint route and retain acknowledgement."
    },
    {
      "value": "facility",
      "label": "Hostel facility or safety issue",
      "office": "Warden / district authority",
      "nextStep": "Report the facility concern through the official channel without publishing resident details."
    }
  ],
  "evidence": [
    "Official hostel prospectus or admission notice URL",
    "Department and hostel category",
    "Application window and publication date",
    "Published fee schedule and effective date",
    "Resident grievance acknowledgement"
  ],
  "questions": [
    "Which department owns the hostel?",
    "Which beneficiary category and prospectus apply?",
    "What stage of selection or renewal is involved?",
    "Which officer handles resident grievances?"
  ],
  "safety": [
    "Do not enter student names, roll numbers, identity numbers or certificates.",
    "Do not publish room numbers, resident rosters or security arrangements.",
    "This navigator does not determine admission or guarantee a hostel seat."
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
