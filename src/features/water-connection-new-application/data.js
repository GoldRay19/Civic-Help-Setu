export const FEATURE = {
  "slug": "water-connection-new-application",
  "title": "Water connection new application checklist",
  "summary": "A source-first checklist for preparing a new public water connection application.",
  "warning": "This workspace is not a water utility portal and does not submit or approve a connection. Confirm local technical and documentary requirements with the utility authority or licensed professional. Do not attempt unauthorised plumbing or excavation.",
  "groups": [
    "Authority and property scope",
    "Eligibility and service conditions",
    "Documents and application",
    "Inspection and follow-up",
    "Privacy and safety"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Authority and property scope",
      "label": "Identify the water utility or municipal authority responsible for the property.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Authority and property scope",
      "label": "Confirm the service area, ward and property jurisdiction.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Authority and property scope",
      "label": "Locate the current official water connection application portal or notice.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Authority and property scope",
      "label": "Check eligibility, connection categories and published exclusions.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and service conditions",
      "label": "Verify the current application form and document checklist.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and service conditions",
      "label": "Separate mandatory property proof from optional supporting evidence.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and service conditions",
      "label": "Confirm whether an ownership, occupancy or authorised-consent document is required.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and service conditions",
      "label": "Check whether a site plan, plumbing detail or professional certificate is specified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Documents and application",
      "label": "Record fees and deposits only when published by the authority.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Documents and application",
      "label": "Check accepted payment channels and receipt requirements.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Documents and application",
      "label": "Confirm whether a site inspection or appointment is required.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Documents and application",
      "label": "Record submission date and acknowledgement reference privately.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Inspection and follow-up",
      "label": "Check the official process for correcting or supplementing an application.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Inspection and follow-up",
      "label": "Confirm published processing stages and timelines without assuming approval.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Inspection and follow-up",
      "label": "Locate the official status-check and grievance escalation channels.",
      "required": false
    },
    {
      "id": "check-16",
      "group": "Inspection and follow-up",
      "label": "Record helpdesk details only from current official sources.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Privacy and safety",
      "label": "Do not attempt unauthorised plumbing, excavation or connection work.",
      "required": false
    },
    {
      "id": "check-18",
      "group": "Privacy and safety",
      "label": "Use emergency utility channels for leaks, contamination or immediate hazards.",
      "required": false
    },
    {
      "id": "check-19",
      "group": "Privacy and safety",
      "label": "Do not store private property deeds or sensitive identity information here.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and safety",
      "label": "Mark unclear technical requirements for confirmation by the utility authority.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official utility portal",
    "Municipal notice",
    "Water supply regulation",
    "Written authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
