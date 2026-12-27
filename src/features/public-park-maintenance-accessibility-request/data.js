export const FEATURE = {
  "slug": "public-park-maintenance-accessibility-request",
  "title": "Public park maintenance and accessibility request guide",
  "summary": "A public-service preparation workspace for public park maintenance and accessibility request guide.",
  "warning": "This workspace is not operated by a library, park authority or municipality and does not submit service requests. Confirm current hours, access arrangements and procedures with the responsible authority. Do not upload identifiable photographs or sensitive personal data.",
  "groups": [
    "Facility and authority",
    "Eligibility and access",
    "Application or request preparation",
    "Follow-up and escalation",
    "Accessibility and privacy"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Facility and authority",
      "label": "Identify the public authority or facility operator responsible for public park maintenance and accessibility request guide.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Facility and authority",
      "label": "Confirm the service area, branch or facility coverage.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Facility and authority",
      "label": "Locate the current official portal, directory or published notice.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Facility and authority",
      "label": "Check membership, access or request eligibility and exclusions.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and access",
      "label": "Verify published opening hours and service availability before visiting.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and access",
      "label": "Check the current form and supporting document requirements.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and access",
      "label": "Separate mandatory documents from optional evidence.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and access",
      "label": "Confirm whether an appointment or in-person visit is required.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Application or request preparation",
      "label": "Check published fees, concessions or renewal conditions only from official sources.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Application or request preparation",
      "label": "Record the official request or membership reference privately.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Application or request preparation",
      "label": "Check how to update, renew, amend or withdraw a request.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Application or request preparation",
      "label": "Identify accessible facilities and published accommodation information.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Follow-up and escalation",
      "label": "Locate the official maintenance, accessibility or feedback channel.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Follow-up and escalation",
      "label": "Check the authority's acknowledgement and status process.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Follow-up and escalation",
      "label": "Record helpdesk details only from current official sources.",
      "required": false
    },
    {
      "id": "check-16",
      "group": "Follow-up and escalation",
      "label": "Keep receipts and correspondence securely.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Accessibility and privacy",
      "label": "Do not include identifiable photographs of visitors or children.",
      "required": false
    },
    {
      "id": "check-18",
      "group": "Accessibility and privacy",
      "label": "Avoid sharing full identity numbers or unnecessary personal information.",
      "required": false
    },
    {
      "id": "check-19",
      "group": "Accessibility and privacy",
      "label": "Mark unavailable accessibility or service details as unverified.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Accessibility and privacy",
      "label": "Escalate urgent safety or access barriers through the competent authority.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official municipal portal",
    "Facility/department notice",
    "Government directory",
    "Written authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
