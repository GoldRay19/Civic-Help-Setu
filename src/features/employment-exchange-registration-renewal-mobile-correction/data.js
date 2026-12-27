export const FEATURE = {
  "slug": "employment-exchange-registration-renewal-mobile-correction",
  "title": "Employment Exchange Registration Renewal and Mobile Number Correction Guide",
  "summary": "A state-aware checklist for employment exchange registration renewal, contact-detail correction and registration certificate retrieval.",
  "warning": "Employment exchange renewal and missed-renewal rules vary by state and registration category. This workspace does not update records or recover accounts. Confirm current rules with the relevant state employment department. Never enter passwords, OTPs, PINs or full identity numbers.",
  "groups": [
    "State employment authority",
    "Renewal eligibility and dates",
    "Mobile correction and records",
    "Submission and certificate retrieval",
    "Missed renewal and grievance"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "State employment authority",
      "label": "Identify the competent authority, service owner and jurisdiction for state employment exchange department, district office and registration jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "State employment authority",
      "label": "Locate the current official portal, prescribed form or notice for state employment exchange department, district office and registration jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "State employment authority",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for state employment exchange department, district office and registration jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "State employment authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for state employment exchange department, district office and registration jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Renewal eligibility and dates",
      "label": "Identify the competent authority, service owner and jurisdiction for registration validity, renewal window, grace provisions and missed-renewal guidance.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Renewal eligibility and dates",
      "label": "Locate the current official portal, prescribed form or notice for registration validity, renewal window, grace provisions and missed-renewal guidance; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Renewal eligibility and dates",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for registration validity, renewal window, grace provisions and missed-renewal guidance; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Renewal eligibility and dates",
      "label": "Record the official source title, HTTPS URL and last-verified date for registration validity, renewal window, grace provisions and missed-renewal guidance; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Mobile correction and records",
      "label": "Identify the competent authority, service owner and jurisdiction for mobile number correction, identity verification and contact update process.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Mobile correction and records",
      "label": "Locate the current official portal, prescribed form or notice for mobile number correction, identity verification and contact update process; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Mobile correction and records",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for mobile number correction, identity verification and contact update process; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Mobile correction and records",
      "label": "Record the official source title, HTTPS URL and last-verified date for mobile number correction, identity verification and contact update process; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Submission and certificate retrieval",
      "label": "Identify the competent authority, service owner and jurisdiction for documents, application channel, acknowledgement and certificate retrieval.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Submission and certificate retrieval",
      "label": "Locate the current official portal, prescribed form or notice for documents, application channel, acknowledgement and certificate retrieval; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Submission and certificate retrieval",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for documents, application channel, acknowledgement and certificate retrieval; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Submission and certificate retrieval",
      "label": "Record the official source title, HTTPS URL and last-verified date for documents, application channel, acknowledgement and certificate retrieval; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Missed renewal and grievance",
      "label": "Identify the competent authority, service owner and jurisdiction for helpdesk escalation, status follow-up and privacy-safe account recovery.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Missed renewal and grievance",
      "label": "Locate the current official portal, prescribed form or notice for helpdesk escalation, status follow-up and privacy-safe account recovery; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Missed renewal and grievance",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for helpdesk escalation, status follow-up and privacy-safe account recovery; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Missed renewal and grievance",
      "label": "Record the official source title, HTTPS URL and last-verified date for helpdesk escalation, status follow-up and privacy-safe account recovery; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "State employment department portal",
    "Employment exchange notice",
    "District employment office directory",
    "Official registration instructions",
    "Written department clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
