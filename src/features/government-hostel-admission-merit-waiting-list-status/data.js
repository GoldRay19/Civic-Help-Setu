export const FEATURE = {
  "slug": "government-hostel-admission-merit-waiting-list-status",
  "title": "Government Hostel Admission Merit List and Waiting List Status Guide",
  "summary": "A student-facing guide to hostel eligibility, published merit lists, waiting-list movement and document-verification follow-up.",
  "warning": "Hostel admission, merit criteria, waiting-list movement and reporting dates are institution- and state-specific. This workspace does not access applicant records or predict admission. Confirm current notices with the hostel authority. Do not store student identity numbers or confidential family documents.",
  "groups": [
    "Hostel authority and admission cycle",
    "Eligibility and merit-list publication",
    "Waiting-list status and document checks",
    "Verification and reporting",
    "Appeal, privacy and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Hostel authority and admission cycle",
      "label": "Identify the competent authority, service owner and jurisdiction for government hostel authority, institution, admission cycle and applicable jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Hostel authority and admission cycle",
      "label": "Locate the current official portal, prescribed form or notice for government hostel authority, institution, admission cycle and applicable jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Hostel authority and admission cycle",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for government hostel authority, institution, admission cycle and applicable jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Hostel authority and admission cycle",
      "label": "Record the official source title, HTTPS URL and last-verified date for government hostel authority, institution, admission cycle and applicable jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and merit-list publication",
      "label": "Identify the competent authority, service owner and jurisdiction for published eligibility criteria, merit-list notice and selection methodology.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and merit-list publication",
      "label": "Locate the current official portal, prescribed form or notice for published eligibility criteria, merit-list notice and selection methodology; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and merit-list publication",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for published eligibility criteria, merit-list notice and selection methodology; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and merit-list publication",
      "label": "Record the official source title, HTTPS URL and last-verified date for published eligibility criteria, merit-list notice and selection methodology; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Waiting-list status and document checks",
      "label": "Identify the competent authority, service owner and jurisdiction for waiting-list position updates, vacancy notices and official status definitions.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Waiting-list status and document checks",
      "label": "Locate the current official portal, prescribed form or notice for waiting-list position updates, vacancy notices and official status definitions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Waiting-list status and document checks",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for waiting-list position updates, vacancy notices and official status definitions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Waiting-list status and document checks",
      "label": "Record the official source title, HTTPS URL and last-verified date for waiting-list position updates, vacancy notices and official status definitions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Verification and reporting",
      "label": "Identify the competent authority, service owner and jurisdiction for document verification, admission confirmation, reporting dates and acknowledgement.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Verification and reporting",
      "label": "Locate the current official portal, prescribed form or notice for document verification, admission confirmation, reporting dates and acknowledgement; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Verification and reporting",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for document verification, admission confirmation, reporting dates and acknowledgement; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Verification and reporting",
      "label": "Record the official source title, HTTPS URL and last-verified date for document verification, admission confirmation, reporting dates and acknowledgement; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Appeal, privacy and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for official appeal/grievance channel, contact details and student privacy safeguards.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Appeal, privacy and source review",
      "label": "Locate the current official portal, prescribed form or notice for official appeal/grievance channel, contact details and student privacy safeguards; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Appeal, privacy and source review",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official appeal/grievance channel, contact details and student privacy safeguards; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Appeal, privacy and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for official appeal/grievance channel, contact details and student privacy safeguards; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official hostel portal",
    "Government/institution admission notice",
    "Published merit or waiting-list notice",
    "Hostel authority contact directory",
    "Written institution clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
