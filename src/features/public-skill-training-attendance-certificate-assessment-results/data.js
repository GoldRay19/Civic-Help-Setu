export const FEATURE = {
  "slug": "public-skill-training-attendance-certificate-assessment-results",
  "title": "Public Skill Training Course Attendance Certificate and Assessment Result Guide",
  "summary": "A trainee-facing workspace for obtaining attendance records, assessment outcomes and course-completion certificates from authorised providers.",
  "warning": "This workspace does not access learner records or guarantee an assessment outcome or certificate. Confirm provider-specific rules and results with the authorised training centre or official portal. Do not store login credentials, full identity numbers or private learner records.",
  "groups": [
    "Provider and course identity",
    "Attendance and assessment records",
    "Certificate eligibility and documents",
    "Correction and delayed-result follow-up",
    "Privacy and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Provider and course identity",
      "label": "Identify the competent authority, service owner and jurisdiction for authorised training provider, scheme, course and training-centre identity.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Provider and course identity",
      "label": "Locate the current official portal, prescribed form or notice for authorised training provider, scheme, course and training-centre identity; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Provider and course identity",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for authorised training provider, scheme, course and training-centre identity; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Provider and course identity",
      "label": "Record the official source title, HTTPS URL and last-verified date for authorised training provider, scheme, course and training-centre identity; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Attendance and assessment records",
      "label": "Identify the competent authority, service owner and jurisdiction for attendance register access, learner record and assessment schedule.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Attendance and assessment records",
      "label": "Locate the current official portal, prescribed form or notice for attendance register access, learner record and assessment schedule; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Attendance and assessment records",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for attendance register access, learner record and assessment schedule; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Attendance and assessment records",
      "label": "Record the official source title, HTTPS URL and last-verified date for attendance register access, learner record and assessment schedule; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Certificate eligibility and documents",
      "label": "Identify the competent authority, service owner and jurisdiction for assessment outcome publication, certificate eligibility and completion criteria.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Certificate eligibility and documents",
      "label": "Locate the current official portal, prescribed form or notice for assessment outcome publication, certificate eligibility and completion criteria; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Certificate eligibility and documents",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for assessment outcome publication, certificate eligibility and completion criteria; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Certificate eligibility and documents",
      "label": "Record the official source title, HTTPS URL and last-verified date for assessment outcome publication, certificate eligibility and completion criteria; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Correction and delayed-result follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for correction request for attendance or assessment data and required proof.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Correction and delayed-result follow-up",
      "label": "Locate the current official portal, prescribed form or notice for correction request for attendance or assessment data and required proof; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Correction and delayed-result follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for correction request for attendance or assessment data and required proof; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Correction and delayed-result follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for correction request for attendance or assessment data and required proof; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Privacy and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for delayed result/certificate follow-up, grievance contact and privacy safeguards.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Privacy and source review",
      "label": "Locate the current official portal, prescribed form or notice for delayed result/certificate follow-up, grievance contact and privacy safeguards; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Privacy and source review",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for delayed result/certificate follow-up, grievance contact and privacy safeguards; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for delayed result/certificate follow-up, grievance contact and privacy safeguards; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official skill development portal",
    "Training provider notice",
    "Assessment agency publication",
    "Government scheme notification",
    "Written training-centre clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
