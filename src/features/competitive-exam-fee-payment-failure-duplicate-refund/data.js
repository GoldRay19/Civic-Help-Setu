export const FEATURE = {
  "slug": "competitive-exam-fee-payment-failure-duplicate-refund",
  "title": "Competitive Exam Fee Payment Failure and Duplicate Transaction Refund Guide",
  "summary": "A safe transaction-recovery checklist for failed or duplicate competitive-exam fee payments and official refund escalation.",
  "warning": "This workspace does not access payment systems or initiate refunds. Verify the transaction status with the official exam portal and bank/payment provider. Never share OTPs, passwords, CVV, card PINs, UPI PINs or full account details. Beware of recovery scams.",
  "groups": [
    "Exam authority and payment portal",
    "Transaction status and reconciliation",
    "Evidence and bank reference",
    "Refund request and follow-up",
    "Financial privacy and fraud prevention"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Exam authority and payment portal",
      "label": "Identify the competent authority, service owner and jurisdiction for exam conducting body, application portal and payment gateway authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Exam authority and payment portal",
      "label": "Locate the current official portal, prescribed form or notice for exam conducting body, application portal and payment gateway authority; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Exam authority and payment portal",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for exam conducting body, application portal and payment gateway authority; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Exam authority and payment portal",
      "label": "Record the official source title, HTTPS URL and last-verified date for exam conducting body, application portal and payment gateway authority; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Transaction status and reconciliation",
      "label": "Identify the competent authority, service owner and jurisdiction for failed transaction, pending payment, duplicate debit and application status definitions.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Transaction status and reconciliation",
      "label": "Locate the current official portal, prescribed form or notice for failed transaction, pending payment, duplicate debit and application status definitions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Transaction status and reconciliation",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for failed transaction, pending payment, duplicate debit and application status definitions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Transaction status and reconciliation",
      "label": "Record the official source title, HTTPS URL and last-verified date for failed transaction, pending payment, duplicate debit and application status definitions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Evidence and bank reference",
      "label": "Identify the competent authority, service owner and jurisdiction for bank transaction reference, portal receipt, date/time and non-sensitive evidence checklist.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Evidence and bank reference",
      "label": "Locate the current official portal, prescribed form or notice for bank transaction reference, portal receipt, date/time and non-sensitive evidence checklist; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Evidence and bank reference",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for bank transaction reference, portal receipt, date/time and non-sensitive evidence checklist; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Evidence and bank reference",
      "label": "Record the official source title, HTTPS URL and last-verified date for bank transaction reference, portal receipt, date/time and non-sensitive evidence checklist; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Refund request and follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for official refund eligibility, reconciliation request, escalation and expected process.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Refund request and follow-up",
      "label": "Locate the current official portal, prescribed form or notice for official refund eligibility, reconciliation request, escalation and expected process; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Refund request and follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official refund eligibility, reconciliation request, escalation and expected process; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Refund request and follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for official refund eligibility, reconciliation request, escalation and expected process; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Financial privacy and fraud prevention",
      "label": "Identify the competent authority, service owner and jurisdiction for bank/payment-provider contact route, fraud warning and credential protection.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Financial privacy and fraud prevention",
      "label": "Locate the current official portal, prescribed form or notice for bank/payment-provider contact route, fraud warning and credential protection; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Financial privacy and fraud prevention",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for bank/payment-provider contact route, fraud warning and credential protection; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Financial privacy and fraud prevention",
      "label": "Record the official source title, HTTPS URL and last-verified date for bank/payment-provider contact route, fraud warning and credential protection; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official examination portal",
    "Exam authority payment/refund notice",
    "Payment gateway help page",
    "Bank/provider official grievance channel",
    "Government consumer grievance portal"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
