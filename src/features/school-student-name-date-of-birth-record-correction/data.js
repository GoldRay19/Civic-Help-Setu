export const FEATURE = {
  "slug": "school-student-name-date-of-birth-record-correction",
  "title": "School Student Name and Date of Birth Record Correction Guide",
  "summary": "A board- and state-aware preparation guide for correcting student name or date-of-birth entries in school and examination records.",
  "warning": "Student record correction rules differ by board, state, record type and stage of education. This is not a legal determination or record-editing service. Confirm current rules with the school and relevant board. Do not enter children's full identity details or upload certificates here.",
  "groups": [
    "School, board and record authority",
    "Correction eligibility and rules",
    "Supporting proof and application",
    "School/board verification and appeal",
    "Minor privacy and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "School, board and record authority",
      "label": "Identify the competent authority, service owner and jurisdiction for school record custodian, education board and state jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "School, board and record authority",
      "label": "Locate the current official portal, prescribed form or notice for school record custodian, education board and state jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "School, board and record authority",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for school record custodian, education board and state jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "School, board and record authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for school record custodian, education board and state jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Correction eligibility and rules",
      "label": "Identify the competent authority, service owner and jurisdiction for name or date-of-birth correction rules, permissible scope and time windows.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Correction eligibility and rules",
      "label": "Locate the current official portal, prescribed form or notice for name or date-of-birth correction rules, permissible scope and time windows; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Correction eligibility and rules",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for name or date-of-birth correction rules, permissible scope and time windows; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Correction eligibility and rules",
      "label": "Record the official source title, HTTPS URL and last-verified date for name or date-of-birth correction rules, permissible scope and time windows; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Supporting proof and application",
      "label": "Identify the competent authority, service owner and jurisdiction for officially accepted documentary proof and supporting record checklist.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Supporting proof and application",
      "label": "Locate the current official portal, prescribed form or notice for officially accepted documentary proof and supporting record checklist; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Supporting proof and application",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for officially accepted documentary proof and supporting record checklist; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Supporting proof and application",
      "label": "Record the official source title, HTTPS URL and last-verified date for officially accepted documentary proof and supporting record checklist; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "School/board verification and appeal",
      "label": "Identify the competent authority, service owner and jurisdiction for school verification, board submission, acknowledgement and correction status.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "School/board verification and appeal",
      "label": "Locate the current official portal, prescribed form or notice for school verification, board submission, acknowledgement and correction status; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "School/board verification and appeal",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for school verification, board submission, acknowledgement and correction status; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "School/board verification and appeal",
      "label": "Record the official source title, HTTPS URL and last-verified date for school verification, board submission, acknowledgement and correction status; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Minor privacy and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for board-level escalation, legal limitations and protection of minor student data.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Minor privacy and source review",
      "label": "Locate the current official portal, prescribed form or notice for board-level escalation, legal limitations and protection of minor student data; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Minor privacy and source review",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for board-level escalation, legal limitations and protection of minor student data; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Minor privacy and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for board-level escalation, legal limitations and protection of minor student data; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official education board portal",
    "State education department notice",
    "School authority circular",
    "Board correction form/instructions",
    "Written board clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
