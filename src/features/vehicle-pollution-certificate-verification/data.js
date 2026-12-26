export const FEATURE = {
  "slug": "vehicle-pollution-certificate-verification",
  "title": "Vehicle pollution certificate verification guide",
  "summary": "A source-first checklist for vehicle pollution certificate verification guide.",
  "warning": "This workspace does not connect to railway, transport or vehicle databases and cannot verify a live status. Use the official authority portal for actual verification. Never share OTPs, passwords, payment PINs or bank credentials.",
  "groups": [
    "Identify the service",
    "Eligibility and records",
    "Official submission or verification",
    "Status and escalation",
    "Privacy and fraud prevention"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Identify the service",
      "label": "Identify the official authority or operator for vehicle pollution certificate verification guide.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Identify the service",
      "label": "Locate the current official service portal and relevant notice.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Identify the service",
      "label": "Confirm the geographic and service scope of the guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Identify the service",
      "label": "Check the eligibility conditions and published exclusions.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and records",
      "label": "Verify the official application, verification or status channel.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and records",
      "label": "Check the current document and reference-number requirements.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and records",
      "label": "Separate mandatory details from optional supporting evidence.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and records",
      "label": "Confirm any appointment or in-person requirement.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Official submission or verification",
      "label": "Use only fees and timelines published by the authority.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Official submission or verification",
      "label": "Keep receipts and reference numbers in a secure place.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Official submission or verification",
      "label": "Check the official correction or resubmission process.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Official submission or verification",
      "label": "Confirm how the official portal displays status updates.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Status and escalation",
      "label": "Locate the published grievance or escalation procedure.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Status and escalation",
      "label": "Record helpdesk details only from the official source.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Status and escalation",
      "label": "Check notices for current rules and recent changes.",
      "required": false
    },
    {
      "id": "check-16",
      "group": "Status and escalation",
      "label": "Never share OTPs, passwords, payment PINs or bank credentials.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Privacy and fraud prevention",
      "label": "Do not enter complete identity or vehicle-owner details in this local tool.",
      "required": false
    },
    {
      "id": "check-18",
      "group": "Privacy and fraud prevention",
      "label": "Avoid unofficial links and verify the domain before submitting information.",
      "required": false
    },
    {
      "id": "check-19",
      "group": "Privacy and fraud prevention",
      "label": "Mark unavailable information as unverified rather than guessing.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and fraud prevention",
      "label": "For urgent or disputed cases, contact the competent authority directly.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official portal",
    "Government notification",
    "Operator publication",
    "Written authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
