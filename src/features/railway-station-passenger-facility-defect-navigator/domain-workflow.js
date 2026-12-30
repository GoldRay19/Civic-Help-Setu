export const DOMAIN_WORKFLOW = {
  "heading": "Station facility defect triage",
  "issueTypes": [
    {
      "value": "lift",
      "label": "Lift or escalator defect",
      "office": "Station manager / railway engineering",
      "nextStep": "Notify station staff promptly if a passenger safety hazard is present."
    },
    {
      "value": "amenity",
      "label": "Toilet, drinking water or public amenity",
      "office": "Station manager / division passenger amenities",
      "nextStep": "Record the public facility location and observation date."
    },
    {
      "value": "signage",
      "label": "Signage or wayfinding defect",
      "office": "Station manager / station engineering",
      "nextStep": "Describe the missing or unclear public sign without entering restricted areas."
    },
    {
      "value": "access",
      "label": "Accessibility barrier",
      "office": "Station manager / designated accessibility contact",
      "nextStep": "Ask for the published assistance arrangement and safe alternative route."
    },
    {
      "value": "platform",
      "label": "Platform or passenger area defect",
      "office": "Station manager / railway engineering",
      "nextStep": "Use the official passenger grievance channel and retain its reference."
    },
    {
      "value": "urgent",
      "label": "Immediate passenger safety concern",
      "office": "Station staff / official emergency channel",
      "nextStep": "Do not approach moving trains or attempt repairs; follow station safety instructions."
    }
  ],
  "evidence": [
    "Official station name or public code",
    "Facility type and public area",
    "Observation date and time",
    "Official complaint acknowledgement"
  ],
  "safeguards": [
    "Do not enter PNR, ticket number or passenger identity details.",
    "Avoid images of identifiable passengers or security-sensitive operations.",
    "Do not obstruct railway operations or attempt repairs."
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
