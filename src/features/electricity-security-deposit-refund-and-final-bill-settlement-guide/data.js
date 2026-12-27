export const FEATURE = {
  "slug": "electricity-security-deposit-refund-and-final-bill-settlement-guide",
  "title": "Electricity Security Deposit Refund and Final Bill Settlement Guide",
  "summary": "Organise a request for eligible electricity security deposit refund after closure or transfer, including final meter reading, bill reconciliation and grievance follow-up.",
  "warning": "Refund eligibility and settlement periods vary by DISCOM and applicable regulations. Never put bank account credentials, OTPs or full consumer identifiers in this workspace. Verify any refund amount directly with the provider.",
  "groups": [
    "Distribution company and account jurisdiction",
    "Connection closure and final reading",
    "Final bill and deposit reconciliation",
    "Refund request evidence",
    "Acknowledgement and grievance escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Distribution company and account jurisdiction",
      "label": "Confirm the authorised provider and jurisdiction for DISCOM, consumer service area and official account service channel.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Distribution company and account jurisdiction",
      "label": "Locate the current official form, portal or service notice for DISCOM, consumer service area and official account service channel; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Distribution company and account jurisdiction",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for DISCOM, consumer service area and official account service channel; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Distribution company and account jurisdiction",
      "label": "Record the official source title, HTTPS URL and last verification date for DISCOM, consumer service area and official account service channel; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Connection closure and final reading",
      "label": "Confirm the authorised provider and jurisdiction for closure or transfer request, final meter reading and meter removal record where applicable.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Connection closure and final reading",
      "label": "Locate the current official form, portal or service notice for closure or transfer request, final meter reading and meter removal record where applicable; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Connection closure and final reading",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for closure or transfer request, final meter reading and meter removal record where applicable; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Connection closure and final reading",
      "label": "Record the official source title, HTTPS URL and last verification date for closure or transfer request, final meter reading and meter removal record where applicable; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Final bill and deposit reconciliation",
      "label": "Confirm the authorised provider and jurisdiction for final bill, outstanding dues, deposit entry and published refund rules.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Final bill and deposit reconciliation",
      "label": "Locate the current official form, portal or service notice for final bill, outstanding dues, deposit entry and published refund rules; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Final bill and deposit reconciliation",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for final bill, outstanding dues, deposit entry and published refund rules; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Final bill and deposit reconciliation",
      "label": "Record the official source title, HTTPS URL and last verification date for final bill, outstanding dues, deposit entry and published refund rules; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Refund request evidence",
      "label": "Confirm the authorised provider and jurisdiction for official receipt, bank details submitted only through secure provider channels and supporting records.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Refund request evidence",
      "label": "Locate the current official form, portal or service notice for official receipt, bank details submitted only through secure provider channels and supporting records; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Refund request evidence",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for official receipt, bank details submitted only through secure provider channels and supporting records; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Refund request evidence",
      "label": "Record the official source title, HTTPS URL and last verification date for official receipt, bank details submitted only through secure provider channels and supporting records; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and grievance escalation",
      "label": "Confirm the authorised provider and jurisdiction for application acknowledgement, published grievance officer and escalation path.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and grievance escalation",
      "label": "Locate the current official form, portal or service notice for application acknowledgement, published grievance officer and escalation path; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and grievance escalation",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for application acknowledgement, published grievance officer and escalation path; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and grievance escalation",
      "label": "Record the official source title, HTTPS URL and last verification date for application acknowledgement, published grievance officer and escalation path; mark unknown information unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Authorised provider portal",
    "DISCOM or oil marketing company notice",
    "Published consumer service regulations",
    "Official grievance channel",
    "Written provider clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
