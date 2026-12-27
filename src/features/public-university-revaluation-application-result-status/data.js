export const FEATURE = {
  "slug": "public-university-revaluation-application-result-status",
  "title": "Public University Revaluation Application and Result Status Checklist",
  "summary": "A university-aware checklist for revaluation eligibility windows, answer-script access where offered, fee payment and result tracking.",
  "warning": "Revaluation rules, fees, answer-script access and deadlines vary by university, course and examination session. This workspace does not submit applications or predict revised marks. Verify the current official university notice. Do not store login credentials or payment details.",
  "groups": [
    "University and examination authority",
    "Eligibility window and regulations",
    "Application and answer-script access",
    "Fee payment and result tracking",
    "Deadline and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "University and examination authority",
      "label": "Identify the competent authority, service owner and jurisdiction for university examination branch, academic session and competent examination authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "University and examination authority",
      "label": "Locate the current official portal, prescribed form or notice for university examination branch, academic session and competent examination authority; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "University and examination authority",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for university examination branch, academic session and competent examination authority; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "University and examination authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for university examination branch, academic session and competent examination authority; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility window and regulations",
      "label": "Identify the competent authority, service owner and jurisdiction for revaluation eligibility, application window, excluded papers and applicable regulations.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility window and regulations",
      "label": "Locate the current official portal, prescribed form or notice for revaluation eligibility, application window, excluded papers and applicable regulations; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility window and regulations",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for revaluation eligibility, application window, excluded papers and applicable regulations; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility window and regulations",
      "label": "Record the official source title, HTTPS URL and last-verified date for revaluation eligibility, application window, excluded papers and applicable regulations; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Application and answer-script access",
      "label": "Identify the competent authority, service owner and jurisdiction for answer-script photocopy/inspection availability and official request process.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Application and answer-script access",
      "label": "Locate the current official portal, prescribed form or notice for answer-script photocopy/inspection availability and official request process; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Application and answer-script access",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for answer-script photocopy/inspection availability and official request process; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Application and answer-script access",
      "label": "Record the official source title, HTTPS URL and last-verified date for answer-script photocopy/inspection availability and official request process; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Fee payment and result tracking",
      "label": "Identify the competent authority, service owner and jurisdiction for application form, fee payment receipt, reference number and result publication status.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Fee payment and result tracking",
      "label": "Locate the current official portal, prescribed form or notice for application form, fee payment receipt, reference number and result publication status; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Fee payment and result tracking",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for application form, fee payment receipt, reference number and result publication status; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Fee payment and result tracking",
      "label": "Record the official source title, HTTPS URL and last-verified date for application form, fee payment receipt, reference number and result publication status; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Deadline and grievance follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for deadline alerts, correction requests and official grievance escalation.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Deadline and grievance follow-up",
      "label": "Locate the current official portal, prescribed form or notice for deadline alerts, correction requests and official grievance escalation; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Deadline and grievance follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for deadline alerts, correction requests and official grievance escalation; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Deadline and grievance follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for deadline alerts, correction requests and official grievance escalation; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official university examination portal",
    "University ordinance/regulation",
    "Examination notification",
    "Published fee schedule",
    "Registrar/examination grievance notice"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
