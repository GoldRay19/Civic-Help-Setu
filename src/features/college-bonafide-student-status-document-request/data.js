export const FEATURE = {
  "slug": "college-bonafide-student-status-document-request",
  "title": "College Bonafide Certificate and Student Status Document Request Guide",
  "summary": "A reusable student workspace for requesting bonafide, study and conduct certificates and following up on delayed institutional records.",
  "warning": "Certificate formats, fees, issuance times and eligibility are institution-specific. This workspace does not issue certificates or verify enrolment. Confirm current procedures with the college/registrar. Do not store student identity numbers, passwords or private academic records.",
  "groups": [
    "College and registrar authority",
    "Certificate purpose and eligibility",
    "Request form and supporting details",
    "Fee, issuance and collection follow-up",
    "Student privacy and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "College and registrar authority",
      "label": "Identify the competent authority, service owner and jurisdiction for college, university affiliation and registrar/student-section jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "College and registrar authority",
      "label": "Locate the current official portal, prescribed form or notice for college, university affiliation and registrar/student-section jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "College and registrar authority",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for college, university affiliation and registrar/student-section jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "College and registrar authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for college, university affiliation and registrar/student-section jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Certificate purpose and eligibility",
      "label": "Identify the competent authority, service owner and jurisdiction for bonafide, study, conduct and student-status certificate purpose and eligibility.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Certificate purpose and eligibility",
      "label": "Locate the current official portal, prescribed form or notice for bonafide, study, conduct and student-status certificate purpose and eligibility; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Certificate purpose and eligibility",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for bonafide, study, conduct and student-status certificate purpose and eligibility; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Certificate purpose and eligibility",
      "label": "Record the official source title, HTTPS URL and last-verified date for bonafide, study, conduct and student-status certificate purpose and eligibility; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Request form and supporting details",
      "label": "Identify the competent authority, service owner and jurisdiction for official request form, minimum details and supporting document requirements.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Request form and supporting details",
      "label": "Locate the current official portal, prescribed form or notice for official request form, minimum details and supporting document requirements; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Request form and supporting details",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official request form, minimum details and supporting document requirements; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Request form and supporting details",
      "label": "Record the official source title, HTTPS URL and last-verified date for official request form, minimum details and supporting document requirements; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Fee, issuance and collection follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for published certificate fee, receipt, expected issuance and collection channel.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Fee, issuance and collection follow-up",
      "label": "Locate the current official portal, prescribed form or notice for published certificate fee, receipt, expected issuance and collection channel; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Fee, issuance and collection follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for published certificate fee, receipt, expected issuance and collection channel; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Fee, issuance and collection follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for published certificate fee, receipt, expected issuance and collection channel; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Student privacy and escalation",
      "label": "Identify the competent authority, service owner and jurisdiction for delay follow-up, grievance authority and safe handling of student records.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Student privacy and escalation",
      "label": "Locate the current official portal, prescribed form or notice for delay follow-up, grievance authority and safe handling of student records; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Student privacy and escalation",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for delay follow-up, grievance authority and safe handling of student records; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Student privacy and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for delay follow-up, grievance authority and safe handling of student records; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official college website",
    "University registrar notice",
    "Student section form",
    "Published fee schedule",
    "Written institution clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
