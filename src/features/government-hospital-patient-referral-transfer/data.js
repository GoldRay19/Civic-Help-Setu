export const FEATURE = {
  "slug": "government-hospital-patient-referral-transfer",
  "title": "Government hospital patient referral and transfer checklist",
  "summary": "A practical, source-first preparation workspace for government hospital patient referral and transfer checklist.",
  "warning": "This workspace is an organisational aid, not an official application, referral, approval or legal/medical determination. Confirm every requirement with the responsible authority before acting.",
  "groups": [
    "Before you begin",
    "Eligibility and requirements",
    "Documents and evidence",
    "Submission and follow-up",
    "Privacy and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Before you begin",
      "label": "Confirm the responsible government department and jurisdiction from its official portal.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Before you begin",
      "label": "Check the latest official notice, service description and effective date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Before you begin",
      "label": "Confirm who is eligible to use the service and any stated exclusions.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Before you begin",
      "label": "Record the official application or appointment channel and its HTTPS URL.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and requirements",
      "label": "Check whether an appointment, referral, token or prior approval is required.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and requirements",
      "label": "Verify the current document list against the issuing authority's instructions.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and requirements",
      "label": "Separate mandatory documents from optional supporting material.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and requirements",
      "label": "Check whether originals, self-attested copies or certified copies are requested.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Documents and evidence",
      "label": "Confirm whether translations, photographs or prescribed forms are required.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Documents and evidence",
      "label": "Record fees only when published by the responsible authority.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Documents and evidence",
      "label": "Check accepted payment methods and whether an official receipt is issued.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Documents and evidence",
      "label": "Confirm the submission location, counter, office hours and accessibility details.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Submission and follow-up",
      "label": "Record the appointment or submission reference in a private place.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Submission and follow-up",
      "label": "Check the official process for rescheduling, correction or cancellation.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Submission and follow-up",
      "label": "Identify the published helpdesk and grievance escalation route.",
      "required": false
    },
    {
      "id": "check-16",
      "group": "Submission and follow-up",
      "label": "Record expected processing times only when the authority publishes them.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Privacy and escalation",
      "label": "Check how status updates and acknowledgements are provided.",
      "required": false
    },
    {
      "id": "check-18",
      "group": "Privacy and escalation",
      "label": "Avoid sharing passwords, OTPs, full identity numbers or unnecessary personal data.",
      "required": false
    },
    {
      "id": "check-19",
      "group": "Privacy and escalation",
      "label": "Keep copies of official receipts and submitted-document inventories securely.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and escalation",
      "label": "Mark unclear or unavailable requirements for confirmation with the authority.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official government portal",
    "Department notice",
    "Service directory",
    "Written authority clarification"
  ]
};

export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', title: '', url: '', publishedAt: '',
  verifiedAt: '', section: '', status: 'unverified',
};
