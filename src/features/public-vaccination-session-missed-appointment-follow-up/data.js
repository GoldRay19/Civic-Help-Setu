export const FEATURE = {
  "slug": "public-vaccination-session-missed-appointment-follow-up",
  "title": "Public Vaccination Session Location and Missed Appointment Follow-Up Guide",
  "summary": "A health-information workspace for checking officially published vaccination sessions and preparing a safe follow-up after a missed appointment.",
  "warning": "This tool does not show live session availability, book appointments or provide medical advice. Confirm current session details and clinical questions with an authorised health worker or official health portal. Do not enter full identity numbers or upload health records.",
  "groups": [
    "Official session and facility",
    "Eligibility and schedule confirmation",
    "Appointment and record preparation",
    "Missed-session follow-up",
    "Health privacy and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Official session and facility",
      "label": "Identify the competent authority, service owner and jurisdiction for official public vaccination session location and facility coverage.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Official session and facility",
      "label": "Locate the current official portal, form, schedule or notice covering official public vaccination session location and facility coverage; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Official session and facility",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for official public vaccination session location and facility coverage; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Official session and facility",
      "label": "Record the official source title, HTTPS URL and last-verified date for official public vaccination session location and facility coverage; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Eligibility and schedule confirmation",
      "label": "Identify the competent authority, service owner and jurisdiction for vaccine eligibility, dose schedule and clinical guidance from authorised health sources.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Eligibility and schedule confirmation",
      "label": "Locate the current official portal, form, schedule or notice covering vaccine eligibility, dose schedule and clinical guidance from authorised health sources; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Eligibility and schedule confirmation",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for vaccine eligibility, dose schedule and clinical guidance from authorised health sources; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Eligibility and schedule confirmation",
      "label": "Record the official source title, HTTPS URL and last-verified date for vaccine eligibility, dose schedule and clinical guidance from authorised health sources; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Appointment and record preparation",
      "label": "Identify the competent authority, service owner and jurisdiction for appointment confirmation, slot record and facility instructions.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Appointment and record preparation",
      "label": "Locate the current official portal, form, schedule or notice covering appointment confirmation, slot record and facility instructions; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Appointment and record preparation",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for appointment confirmation, slot record and facility instructions; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Appointment and record preparation",
      "label": "Record the official source title, HTTPS URL and last-verified date for appointment confirmation, slot record and facility instructions; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Missed-session follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for missed appointment rescheduling, next-session confirmation and authorised contact route.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Missed-session follow-up",
      "label": "Locate the current official portal, form, schedule or notice covering missed appointment rescheduling, next-session confirmation and authorised contact route; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Missed-session follow-up",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for missed appointment rescheduling, next-session confirmation and authorised contact route; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Missed-session follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for missed appointment rescheduling, next-session confirmation and authorised contact route; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Health privacy and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for vaccination record retrieval, privacy safeguards and official grievance/support channel.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Health privacy and source review",
      "label": "Locate the current official portal, form, schedule or notice covering vaccination record retrieval, privacy safeguards and official grievance/support channel; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Health privacy and source review",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for vaccination record retrieval, privacy safeguards and official grievance/support channel; separate mandatory rules from general advice.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Health privacy and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for vaccination record retrieval, privacy safeguards and official grievance/support channel; mark missing or conflicting details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official health department portal",
    "Authorised vaccination platform",
    "Public health centre notice",
    "Government immunisation schedule",
    "Written facility clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
