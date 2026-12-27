export const FEATURE = {
  "slug": "government-hospital-opd-cancellation-refund-policy",
  "title": "Government Hospital OPD Appointment Cancellation and Refund Policy Guide",
  "summary": "A facility-aware workspace for checking official OPD cancellation, rescheduling and published refund procedures.",
  "warning": "Cancellation and refund terms vary by hospital, portal, appointment type and payment channel. This workspace does not cancel bookings or initiate refunds. Confirm the current policy with the booking portal or hospital helpdesk. Do not store patient identifiers, payment credentials or medical records.",
  "groups": [
    "Hospital and booking channel",
    "Cancellation eligibility and policy",
    "Refund documents and payment proof",
    "Cancellation and follow-up",
    "Patient privacy and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Hospital and booking channel",
      "label": "Identify the competent authority, scheme owner and jurisdiction for government hospital OPD booking portal and facility-specific booking channel.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Hospital and booking channel",
      "label": "Locate the current official portal, prescribed form or notice for government hospital OPD booking portal and facility-specific booking channel; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Hospital and booking channel",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for government hospital OPD booking portal and facility-specific booking channel; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Hospital and booking channel",
      "label": "Record the official source title, HTTPS URL and last-verified date for government hospital OPD booking portal and facility-specific booking channel; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Cancellation eligibility and policy",
      "label": "Identify the competent authority, scheme owner and jurisdiction for cancellation window, rescheduling rules and appointment status definitions.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Cancellation eligibility and policy",
      "label": "Locate the current official portal, prescribed form or notice for cancellation window, rescheduling rules and appointment status definitions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Cancellation eligibility and policy",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for cancellation window, rescheduling rules and appointment status definitions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Cancellation eligibility and policy",
      "label": "Record the official source title, HTTPS URL and last-verified date for cancellation window, rescheduling rules and appointment status definitions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Refund documents and payment proof",
      "label": "Identify the competent authority, scheme owner and jurisdiction for published refund eligibility, deductions and payment-mode-specific conditions.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Refund documents and payment proof",
      "label": "Locate the current official portal, prescribed form or notice for published refund eligibility, deductions and payment-mode-specific conditions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Refund documents and payment proof",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for published refund eligibility, deductions and payment-mode-specific conditions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Refund documents and payment proof",
      "label": "Record the official source title, HTTPS URL and last-verified date for published refund eligibility, deductions and payment-mode-specific conditions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Cancellation and follow-up",
      "label": "Identify the competent authority, scheme owner and jurisdiction for booking acknowledgement, payment receipt and official cancellation request.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Cancellation and follow-up",
      "label": "Locate the current official portal, prescribed form or notice for booking acknowledgement, payment receipt and official cancellation request; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Cancellation and follow-up",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for booking acknowledgement, payment receipt and official cancellation request; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Cancellation and follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for booking acknowledgement, payment receipt and official cancellation request; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Patient privacy and escalation",
      "label": "Identify the competent authority, scheme owner and jurisdiction for refund tracking, hospital helpdesk escalation and patient-data safeguards.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Patient privacy and escalation",
      "label": "Locate the current official portal, prescribed form or notice for refund tracking, hospital helpdesk escalation and patient-data safeguards; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Patient privacy and escalation",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for refund tracking, hospital helpdesk escalation and patient-data safeguards; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Patient privacy and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for refund tracking, hospital helpdesk escalation and patient-data safeguards; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official hospital portal",
    "Government hospital notice",
    "OPD booking terms",
    "Published refund policy",
    "Hospital helpdesk clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
