export const FEATURE = {
  "slug": "public-health-centre-referral-diagnostic-availability",
  "title": "Public Health Centre Referral Slip and Diagnostic Service Availability Guide",
  "summary": "A public-health-centre preparation guide for referral slips, diagnostic service information, sample collection and report retrieval.",
  "warning": "This workspace does not confirm live diagnostic availability, interpret results or provide medical advice. Confirm current services, sample collection instructions and clinical questions with the health facility or authorised health worker. Do not upload referral slips, reports or patient identifiers.",
  "groups": [
    "Facility and referral jurisdiction",
    "Referral slip and service scope",
    "Diagnostics and collection details",
    "Report retrieval and follow-up",
    "Patient privacy and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Facility and referral jurisdiction",
      "label": "Identify the competent authority, service owner and jurisdiction for public health centre, PHC/CHC and referral facility jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Facility and referral jurisdiction",
      "label": "Locate the current official portal, prescribed form, schedule or notice for public health centre, PHC/CHC and referral facility jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Facility and referral jurisdiction",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for public health centre, PHC/CHC and referral facility jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Facility and referral jurisdiction",
      "label": "Record the official source title, HTTPS URL and last-verified date for public health centre, PHC/CHC and referral facility jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Referral slip and service scope",
      "label": "Identify the competent authority, service owner and jurisdiction for referral slip fields, issuing clinician and receiving facility instructions.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Referral slip and service scope",
      "label": "Locate the current official portal, prescribed form, schedule or notice for referral slip fields, issuing clinician and receiving facility instructions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Referral slip and service scope",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for referral slip fields, issuing clinician and receiving facility instructions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Referral slip and service scope",
      "label": "Record the official source title, HTTPS URL and last-verified date for referral slip fields, issuing clinician and receiving facility instructions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Diagnostics and collection details",
      "label": "Identify the competent authority, service owner and jurisdiction for published diagnostic tests, eligibility, preparation and sample collection schedule.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Diagnostics and collection details",
      "label": "Locate the current official portal, prescribed form, schedule or notice for published diagnostic tests, eligibility, preparation and sample collection schedule; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Diagnostics and collection details",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for published diagnostic tests, eligibility, preparation and sample collection schedule; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Diagnostics and collection details",
      "label": "Record the official source title, HTTPS URL and last-verified date for published diagnostic tests, eligibility, preparation and sample collection schedule; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Report retrieval and follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for report retrieval channel, expected publication notices and authorised follow-up.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Report retrieval and follow-up",
      "label": "Locate the current official portal, prescribed form, schedule or notice for report retrieval channel, expected publication notices and authorised follow-up; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Report retrieval and follow-up",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for report retrieval channel, expected publication notices and authorised follow-up; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Report retrieval and follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for report retrieval channel, expected publication notices and authorised follow-up; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Patient privacy and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for official contact, grievance route, source freshness and patient-data protection.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Patient privacy and source review",
      "label": "Locate the current official portal, prescribed form, schedule or notice for official contact, grievance route, source freshness and patient-data protection; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Patient privacy and source review",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for official contact, grievance route, source freshness and patient-data protection; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Patient privacy and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for official contact, grievance route, source freshness and patient-data protection; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "State health department portal",
    "District health office notice",
    "PHC/CHC service notice",
    "Authorised laboratory publication",
    "Written facility clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
