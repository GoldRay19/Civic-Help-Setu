export const FEATURE = {
  "slug": "university-migration-certificate-application-fee-tracker",
  "title": "University Migration Certificate Application and Fee Receipt Tracker",
  "summary": "A university-aware workspace for preparing migration certificate requests, checking required records and tracking fee-receipt and dispatch follow-up.",
  "warning": "Migration certificate rules, fees and dispatch procedures vary by university and student category. This workspace does not submit applications or verify a certificate. Confirm current registrar instructions. Do not store student identifiers, login credentials or payment details.",
  "groups": [
    "University and registrar authority",
    "Eligibility and required records",
    "Application and fee receipt",
    "Dispatch and returned-request correction",
    "Privacy and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "University and registrar authority",
      "label": "Identify the competent authority, service owner and jurisdiction for university registrar, examination branch and migration certificate issuing authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "University and registrar authority",
      "label": "Locate the current official portal, prescribed form or notice for university registrar, examination branch and migration certificate issuing authority; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "University and registrar authority",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for university registrar, examination branch and migration certificate issuing authority; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "University and registrar authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for university registrar, examination branch and migration certificate issuing authority; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and required records",
      "label": "Identify the competent authority, service owner and jurisdiction for eligibility after course completion, transfer or admission and applicable restrictions.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and required records",
      "label": "Locate the current official portal, prescribed form or notice for eligibility after course completion, transfer or admission and applicable restrictions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and required records",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for eligibility after course completion, transfer or admission and applicable restrictions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and required records",
      "label": "Record the official source title, HTTPS URL and last-verified date for eligibility after course completion, transfer or admission and applicable restrictions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Application and fee receipt",
      "label": "Identify the competent authority, service owner and jurisdiction for marksheets, transfer/leaving certificate, identity proof and other officially required records.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Application and fee receipt",
      "label": "Locate the current official portal, prescribed form or notice for marksheets, transfer/leaving certificate, identity proof and other officially required records; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Application and fee receipt",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for marksheets, transfer/leaving certificate, identity proof and other officially required records; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Application and fee receipt",
      "label": "Record the official source title, HTTPS URL and last-verified date for marksheets, transfer/leaving certificate, identity proof and other officially required records; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Dispatch and returned-request correction",
      "label": "Identify the competent authority, service owner and jurisdiction for application form, fee payment channel, receipt and acknowledgement tracking.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Dispatch and returned-request correction",
      "label": "Locate the current official portal, prescribed form or notice for application form, fee payment channel, receipt and acknowledgement tracking; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Dispatch and returned-request correction",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for application form, fee payment channel, receipt and acknowledgement tracking; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Dispatch and returned-request correction",
      "label": "Record the official source title, HTTPS URL and last-verified date for application form, fee payment channel, receipt and acknowledgement tracking; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Privacy and grievance follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for dispatch status, returned request correction, official contact and grievance escalation.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Privacy and grievance follow-up",
      "label": "Locate the current official portal, prescribed form or notice for dispatch status, returned request correction, official contact and grievance escalation; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Privacy and grievance follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for dispatch status, returned request correction, official contact and grievance escalation; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and grievance follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for dispatch status, returned request correction, official contact and grievance escalation; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official university portal",
    "Registrar/examination branch notice",
    "Migration certificate application form",
    "Published university fee schedule",
    "Official grievance contact"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
