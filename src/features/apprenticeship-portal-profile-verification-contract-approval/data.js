export const FEATURE = {
  "slug": "apprenticeship-portal-profile-verification-contract-approval",
  "title": "Apprenticeship Portal Profile Verification and Contract Approval Checklist",
  "summary": "A candidate preparation workspace for apprenticeship profile checks, establishment verification, contract approval and stipend-record follow-up.",
  "warning": "This workspace does not access apprenticeship accounts, approve contracts or verify stipend payments. Confirm current instructions on the official apprenticeship portal and with the establishment or nodal authority. Never enter passwords, OTPs, full identity numbers or bank credentials.",
  "groups": [
    "Portal and apprenticeship scheme",
    "Candidate profile verification",
    "Establishment and contract review",
    "Stipend and pending approval follow-up",
    "Account safety and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Portal and apprenticeship scheme",
      "label": "Identify the competent authority, service owner and jurisdiction for official apprenticeship portal, scheme and responsible ministry/agency.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Portal and apprenticeship scheme",
      "label": "Locate the current official portal, prescribed form or notice for official apprenticeship portal, scheme and responsible ministry/agency; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Portal and apprenticeship scheme",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official apprenticeship portal, scheme and responsible ministry/agency; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Portal and apprenticeship scheme",
      "label": "Record the official source title, HTTPS URL and last-verified date for official apprenticeship portal, scheme and responsible ministry/agency; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Candidate profile verification",
      "label": "Identify the competent authority, service owner and jurisdiction for candidate profile fields, document consistency and verification status.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Candidate profile verification",
      "label": "Locate the current official portal, prescribed form or notice for candidate profile fields, document consistency and verification status; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Candidate profile verification",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for candidate profile fields, document consistency and verification status; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Candidate profile verification",
      "label": "Record the official source title, HTTPS URL and last-verified date for candidate profile fields, document consistency and verification status; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Establishment and contract review",
      "label": "Identify the competent authority, service owner and jurisdiction for establishment verification, apprenticeship contract terms and approval stage.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Establishment and contract review",
      "label": "Locate the current official portal, prescribed form or notice for establishment verification, apprenticeship contract terms and approval stage; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Establishment and contract review",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for establishment verification, apprenticeship contract terms and approval stage; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Establishment and contract review",
      "label": "Record the official source title, HTTPS URL and last-verified date for establishment verification, apprenticeship contract terms and approval stage; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Stipend and pending approval follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for stipend record, bank-detail mismatch and pending approval troubleshooting.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Stipend and pending approval follow-up",
      "label": "Locate the current official portal, prescribed form or notice for stipend record, bank-detail mismatch and pending approval troubleshooting; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Stipend and pending approval follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for stipend record, bank-detail mismatch and pending approval troubleshooting; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Stipend and pending approval follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for stipend record, bank-detail mismatch and pending approval troubleshooting; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Account safety and escalation",
      "label": "Identify the competent authority, service owner and jurisdiction for official helpdesk, grievance escalation and account-security safeguards.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Account safety and escalation",
      "label": "Locate the current official portal, prescribed form or notice for official helpdesk, grievance escalation and account-security safeguards; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Account safety and escalation",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official helpdesk, grievance escalation and account-security safeguards; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Account safety and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for official helpdesk, grievance escalation and account-security safeguards; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official apprenticeship portal",
    "Ministry/agency notification",
    "Establishment notice",
    "Nodal officer instructions",
    "Official helpdesk publication"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
