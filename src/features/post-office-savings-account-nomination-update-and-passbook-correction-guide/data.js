export const FEATURE = {
  "slug": "post-office-savings-account-nomination-update-and-passbook-correction-guide",
  "title": "Post Office Savings Account Nomination Update and Passbook Correction Guide",
  "summary": "Prepare a post office savings account nomination update or passbook correction request using official forms, branch acknowledgement and complaint channels.",
  "warning": "Never enter account numbers, passwords, PINs, OTPs or financial credentials in this workspace. Nomination rules vary by savings scheme; confirm the current form and process with the post office.",
  "groups": [
    "Account servicing channel and branch",
    "Nomination record review",
    "Passbook discrepancy evidence",
    "Form and supporting document preparation",
    "Acknowledgement and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Account servicing channel and branch",
      "label": "Confirm the competent service authority and jurisdiction for post office branch, savings scheme and official account servicing channel.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Account servicing channel and branch",
      "label": "Locate the current official form, portal or published rule for post office branch, savings scheme and official account servicing channel; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Account servicing channel and branch",
      "label": "Check applicable eligibility, documents, scheme or booking requirements for post office branch, savings scheme and official account servicing channel; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Account servicing channel and branch",
      "label": "Record the official source title, HTTPS URL and last verification date for post office branch, savings scheme and official account servicing channel; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Nomination record review",
      "label": "Confirm the competent service authority and jurisdiction for current nomination entry, eligible nominee details and prescribed nomination form.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Nomination record review",
      "label": "Locate the current official form, portal or published rule for current nomination entry, eligible nominee details and prescribed nomination form; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Nomination record review",
      "label": "Check applicable eligibility, documents, scheme or booking requirements for current nomination entry, eligible nominee details and prescribed nomination form; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Nomination record review",
      "label": "Record the official source title, HTTPS URL and last verification date for current nomination entry, eligible nominee details and prescribed nomination form; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Passbook discrepancy evidence",
      "label": "Confirm the competent service authority and jurisdiction for passbook entry date, transaction line and discrepancy description without exposing account number.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Passbook discrepancy evidence",
      "label": "Locate the current official form, portal or published rule for passbook entry date, transaction line and discrepancy description without exposing account number; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Passbook discrepancy evidence",
      "label": "Check applicable eligibility, documents, scheme or booking requirements for passbook entry date, transaction line and discrepancy description without exposing account number; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Passbook discrepancy evidence",
      "label": "Record the official source title, HTTPS URL and last verification date for passbook entry date, transaction line and discrepancy description without exposing account number; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Form and supporting document preparation",
      "label": "Confirm the competent service authority and jurisdiction for accepted proof, signature or witness requirements specified by the scheme.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Form and supporting document preparation",
      "label": "Locate the current official form, portal or published rule for accepted proof, signature or witness requirements specified by the scheme; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Form and supporting document preparation",
      "label": "Check applicable eligibility, documents, scheme or booking requirements for accepted proof, signature or witness requirements specified by the scheme; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Form and supporting document preparation",
      "label": "Record the official source title, HTTPS URL and last verification date for accepted proof, signature or witness requirements specified by the scheme; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and grievance follow-up",
      "label": "Confirm the competent service authority and jurisdiction for branch acknowledgement, correction status and official postal grievance route.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and grievance follow-up",
      "label": "Locate the current official form, portal or published rule for branch acknowledgement, correction status and official postal grievance route; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and grievance follow-up",
      "label": "Check applicable eligibility, documents, scheme or booking requirements for branch acknowledgement, correction status and official postal grievance route; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and grievance follow-up",
      "label": "Record the official source title, HTTPS URL and last verification date for branch acknowledgement, correction status and official postal grievance route; mark unknown information unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "India Post or Indian Railways portal",
    "Official scheme rules or concession circular",
    "Prescribed application form",
    "Official grievance channel",
    "Written branch or railway authority clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
