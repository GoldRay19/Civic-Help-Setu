export const FEATURE = {
  "slug": "government-scholarship-rejection-correction-checklist",
  "title": "Government Scholarship Application Rejection Reason and Correction Checklist",
  "summary": "A student checklist for understanding official scholarship rejection categories and preparing corrections through the scheme portal.",
  "warning": "Rejection reasons, correction windows and remedies vary by scholarship scheme and academic year. This tool does not access accounts or change application status. Use the official scheme portal and notice. Never enter passwords, OTPs, full identity numbers or bank credentials.",
  "groups": [
    "Scheme and authority",
    "Official rejection status",
    "Document and bank-detail review",
    "Correction and resubmission",
    "Deadline and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Scheme and authority",
      "label": "Identify the competent authority, service owner and jurisdiction for scholarship scheme, state/national authority and academic-year jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Scheme and authority",
      "label": "Locate the current official portal, prescribed form or notice for scholarship scheme, state/national authority and academic-year jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Scheme and authority",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for scholarship scheme, state/national authority and academic-year jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Scheme and authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for scholarship scheme, state/national authority and academic-year jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Official rejection status",
      "label": "Identify the competent authority, service owner and jurisdiction for official rejection reason/status code and scheme-specific explanation.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Official rejection status",
      "label": "Locate the current official portal, prescribed form or notice for official rejection reason/status code and scheme-specific explanation; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Official rejection status",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for official rejection reason/status code and scheme-specific explanation; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Official rejection status",
      "label": "Record the official source title, HTTPS URL and last-verified date for official rejection reason/status code and scheme-specific explanation; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Document and bank-detail review",
      "label": "Identify the competent authority, service owner and jurisdiction for missing documents, institute details, bank validation and data mismatch review.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Document and bank-detail review",
      "label": "Locate the current official portal, prescribed form or notice for missing documents, institute details, bank validation and data mismatch review; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Document and bank-detail review",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for missing documents, institute details, bank validation and data mismatch review; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Document and bank-detail review",
      "label": "Record the official source title, HTTPS URL and last-verified date for missing documents, institute details, bank validation and data mismatch review; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Correction and resubmission",
      "label": "Identify the competent authority, service owner and jurisdiction for permitted correction window, official portal resubmission and acknowledgement.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Correction and resubmission",
      "label": "Locate the current official portal, prescribed form or notice for permitted correction window, official portal resubmission and acknowledgement; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Correction and resubmission",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for permitted correction window, official portal resubmission and acknowledgement; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Correction and resubmission",
      "label": "Record the official source title, HTTPS URL and last-verified date for permitted correction window, official portal resubmission and acknowledgement; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Deadline and grievance follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for scheme helpdesk, nodal officer escalation and deadline/privacy safeguards.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Deadline and grievance follow-up",
      "label": "Locate the current official portal, prescribed form or notice for scheme helpdesk, nodal officer escalation and deadline/privacy safeguards; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Deadline and grievance follow-up",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for scheme helpdesk, nodal officer escalation and deadline/privacy safeguards; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Deadline and grievance follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for scheme helpdesk, nodal officer escalation and deadline/privacy safeguards; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official scholarship portal",
    "Scheme guideline/notification",
    "Institute nodal officer notice",
    "State scholarship department portal",
    "Official grievance/helpdesk publication"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
