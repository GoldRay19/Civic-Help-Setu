export const DOMAIN_WORKFLOW = {
  "heading": "Ferry service and passenger safety triage",
  "issueTypes": [
    {
      "value": "service",
      "label": "Route or timetable information",
      "office": "Ferry operator / route authority",
      "nextStep": "Confirm the official route notice and its publication date."
    },
    {
      "value": "access",
      "label": "Accessibility or boarding assistance",
      "office": "Ferry operator accessibility contact",
      "nextStep": "Ask the operator to confirm the specific terminal and boarding arrangement."
    },
    {
      "value": "safety",
      "label": "Passenger safety or onboard defect",
      "office": "Operator safety office / port authority",
      "nextStep": "For immediate danger, follow onboard instructions and contact the designated emergency channel."
    },
    {
      "value": "fare",
      "label": "Fare or ticketing information",
      "office": "Official operator ticketing office",
      "nextStep": "Compare only dated official fare notices and published ticket conditions."
    },
    {
      "value": "terminal",
      "label": "Terminal facility or amenity defect",
      "office": "Terminal manager / port authority",
      "nextStep": "Record the terminal area and observation date without passenger details."
    },
    {
      "value": "suspension",
      "label": "Suspension or cancellation notice",
      "office": "Issuing ferry authority",
      "nextStep": "Check whether a later official notice supersedes the published notice."
    }
  ],
  "evidence": [
    "Official route or terminal notice",
    "Observation date and broad locality",
    "Published fare or accessibility notice",
    "Operator complaint acknowledgement"
  ],
  "safeguards": [
    "Do not enter passenger names, ticket numbers or payment credentials.",
    "Do not infer live sailing status or weather safety.",
    "Do not photograph identifiable passengers without a lawful basis."
  ],
  "requiredFields": [
    {
      "name": "locality",
      "label": "Station / terminal / district / workplace / clinic locality"
    },
    {
      "name": "issueType",
      "label": "Concern or enquiry type"
    }
  ]
};

export function routeForIssue(issueType) {
  return DOMAIN_WORKFLOW.issueTypes.find((item) => item.value === issueType) || DOMAIN_WORKFLOW.issueTypes[0];
}

export function assessDomainInput(input = {}) {
  const missing = DOMAIN_WORKFLOW.requiredFields
    .filter((field) => !String(input[field.name] || '').trim())
    .map((field) => field.label);
  const route = routeForIssue(input.issueType);
  const noteLength = String(input.notes || '').trim().length;
  const warnings = [...DOMAIN_WORKFLOW.safeguards];
  if (!noteLength) warnings.push('Add a short factual observation before sending an enquiry.');
  if (String(input.publicReference || '').trim()) warnings.push('Check that the reference is public and does not reveal a personal account or identity number.');
  return {
    ready: missing.length === 0,
    missing,
    route,
    warnings,
    status: missing.length === 0 ? 'Ready for personal review' : 'More information needed',
  };
}

export function buildDomainSummary(input = {}) {
  const safe = (value) => String(value || '').trim().replace(/[<>]/g, '').slice(0, 500);
  const result = assessDomainInput(input);
  return [
    DOMAIN_WORKFLOW.heading,
    '',
    'Locality: ' + (safe(input.locality) || 'To be confirmed'),
    'Concern: ' + (result.route?.label || 'Not selected'),
    'Suggested first contact: ' + (result.route?.office || 'Confirm locally'),
    'Suggested next step: ' + (result.route?.nextStep || 'Confirm the current official process.'),
    'Observation date: ' + (safe(input.observedDate) || 'Not recorded'),
    'Public reference: ' + (safe(input.publicReference) || 'Not supplied'),
    '',
    'Factual notes: ' + (safe(input.notes) || 'None supplied'),
    '',
    'This is a preparation note, not an official complaint, legal determination, appointment or confirmation of service availability.',
  ].join('\\n');
}
