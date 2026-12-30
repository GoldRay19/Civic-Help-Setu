export const DOMAIN_WORKFLOW = {
  "heading": "Legal services clinic appointment routing",
  "issueTypes": [
    {
      "value": "clinic",
      "label": "Clinic schedule or location",
      "office": "District Legal Services Authority",
      "nextStep": "Confirm the clinic listing against a current official notice."
    },
    {
      "value": "appointment",
      "label": "Appointment or walk-in procedure",
      "office": "Issuing legal services authority",
      "nextStep": "Ask whether appointment is required and whether the notice remains current."
    },
    {
      "value": "eligibility",
      "label": "Legal aid eligibility enquiry",
      "office": "State or District Legal Services Authority",
      "nextStep": "Use the authority's published eligibility guidance; do not self-certify eligibility."
    },
    {
      "value": "access",
      "label": "Language or accessibility support",
      "office": "Clinic coordinator / legal services authority",
      "nextStep": "Ask what assistance is available and whether an accessible format can be arranged."
    },
    {
      "value": "cancel",
      "label": "Cancelled or changed outreach camp",
      "office": "Issuing legal services authority",
      "nextStep": "Check for a replacement notice before travelling."
    },
    {
      "value": "correction",
      "label": "Directory or contact correction",
      "office": "District Legal Services Authority",
      "nextStep": "Provide the official listing URL and request a factual correction."
    }
  ],
  "evidence": [
    "Authority and district name",
    "Official clinic schedule URL",
    "Event publication and service dates",
    "Public appointment instructions"
  ],
  "safeguards": [
    "Do not enter case facts, case numbers or opposing-party names.",
    "Do not upload privileged legal documents or personal legal correspondence.",
    "This tool does not provide legal advice or determine legal aid eligibility."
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
