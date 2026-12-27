export const FEATURE = {
  "slug": "public-iti-admission-choice-filling-seat-allotment",
  "title": "Public ITI Admission Choice Filling and Seat Allotment Reporting Guide",
  "summary": "A student workflow for understanding official ITI trade choices, allotment rounds, fee steps and institute reporting requirements.",
  "warning": "Seat availability, eligibility, choice rules, fees and reporting dates vary by state and counselling round. This workspace does not submit choices or guarantee allotment. Verify each current round notice on the official state ITI portal. Do not store portal passwords or full identity numbers.",
  "groups": [
    "Admission authority and counselling round",
    "Trade and institute choice filling",
    "Seat allotment and fee requirements",
    "Institute reporting and corrections",
    "Deadlines and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Admission authority and counselling round",
      "label": "Identify the competent authority, service owner and jurisdiction for state ITI admission authority, counselling portal and current admission round.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Admission authority and counselling round",
      "label": "Locate the current official portal, prescribed form or notice for state ITI admission authority, counselling portal and current admission round; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Admission authority and counselling round",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for state ITI admission authority, counselling portal and current admission round; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Admission authority and counselling round",
      "label": "Record the official source title, HTTPS URL and last-verified date for state ITI admission authority, counselling portal and current admission round; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Trade and institute choice filling",
      "label": "Identify the competent authority, service owner and jurisdiction for trade, institute, reservation and choice-priority instructions published for the round.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Trade and institute choice filling",
      "label": "Locate the current official portal, prescribed form or notice for trade, institute, reservation and choice-priority instructions published for the round; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Trade and institute choice filling",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for trade, institute, reservation and choice-priority instructions published for the round; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Trade and institute choice filling",
      "label": "Record the official source title, HTTPS URL and last-verified date for trade, institute, reservation and choice-priority instructions published for the round; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Seat allotment and fee requirements",
      "label": "Identify the competent authority, service owner and jurisdiction for allotment result, acceptance/fee payment and published seat confirmation conditions.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Seat allotment and fee requirements",
      "label": "Locate the current official portal, prescribed form or notice for allotment result, acceptance/fee payment and published seat confirmation conditions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Seat allotment and fee requirements",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for allotment result, acceptance/fee payment and published seat confirmation conditions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Seat allotment and fee requirements",
      "label": "Record the official source title, HTTPS URL and last-verified date for allotment result, acceptance/fee payment and published seat confirmation conditions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Institute reporting and corrections",
      "label": "Identify the competent authority, service owner and jurisdiction for document verification, institute reporting, acknowledgement and correction process.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Institute reporting and corrections",
      "label": "Locate the current official portal, prescribed form or notice for document verification, institute reporting, acknowledgement and correction process; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Institute reporting and corrections",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for document verification, institute reporting, acknowledgement and correction process; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Institute reporting and corrections",
      "label": "Record the official source title, HTTPS URL and last-verified date for document verification, institute reporting, acknowledgement and correction process; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Deadlines and grievance follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for round-wise deadlines, vacancy notices, waiting options and official grievance channel.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Deadlines and grievance follow-up",
      "label": "Locate the current official portal, prescribed form or notice for round-wise deadlines, vacancy notices, waiting options and official grievance channel; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Deadlines and grievance follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for round-wise deadlines, vacancy notices, waiting options and official grievance channel; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Deadlines and grievance follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for round-wise deadlines, vacancy notices, waiting options and official grievance channel; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "State ITI admission portal",
    "Directorate of Training notice",
    "Official counselling schedule",
    "Government ITI institute notice",
    "Written admission authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
