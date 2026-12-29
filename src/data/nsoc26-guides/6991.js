export default {
  "id": "6991",
  "title": "[NSOC26][level2][feature] Disability Pension Application Status and Follow-Up Guide",
  "summary": "Help applicants distinguish disability-pension application stages, prepare a secure status enquiry and identify the responsible State/UT or scheme authority for follow-up.",
  "focus": "This is a preparation and escalation guide, not a live payment tracker. Application, disability certification, eligibility, sanction and payment are separate processes and must be confirmed by the competent authority.",
  "jurisdictionNote": "Disability pension arrangements vary across State/UT schemes and central programmes. Eligibility and required disability certification must be checked against the current scheme notification and competent authority.",
  "steps": [
    {
      "title": "Identify scheme and jurisdiction",
      "detail": "Identify the exact pension scheme, State/UT, district, administering department and disbursing authority. Keep the application number private."
    },
    {
      "title": "Locate the responsible application channel",
      "detail": "Confirm whether the application is for a new pension, renewal, correction or re-verification. Identify the current official portal or office responsible for that stage."
    },
    {
      "title": "Interpret the exact status stage",
      "detail": "Read the exact status wording shown by the authority and record the date viewed. Distinguish document scrutiny, disability certification, eligibility assessment, sanction and payment processing."
    },
    {
      "title": "Resolve a documented requirement",
      "detail": "If a document or verification is pending, ask the responsible office which item is missing, which authority must act and whether an official correction or appointment is required."
    },
    {
      "title": "Escalate through an official channel",
      "detail": "For a delayed or unclear status, submit a reference-based enquiry through the scheme's published helpdesk or grievance channel. Do not share Aadhaar, disability records, bank details or OTPs in this guide or public comments."
    },
    {
      "title": "Retain a safe follow-up record",
      "detail": "Retain the acknowledgement and written response privately. If the decision is adverse, ask for the reason and identify the scheme's published review, appeal or grievance route."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Pension scheme and State/UT authority identified",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-2",
      "label": "Application type and date recorded privately",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-3",
      "label": "Exact portal status and date viewed recorded",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-4",
      "label": "Application stage distinguished from certification and payment",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-5",
      "label": "Missing-document or pending-verification owner identified",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-6",
      "label": "Official follow-up/grievance channel confirmed",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement and written response retained privately",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-8",
      "label": "Review/appeal route checked if a decision is adverse",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    }
  ],
  "scenarios": [
    {
      "title": "Status remains pending",
      "response": "Ask the authority which stage is pending and which office owns the next action. Avoid repeated submissions unless the official process instructs you to do so."
    },
    {
      "title": "Disability certificate or assessment is pending",
      "response": "Contact the competent certifying medical authority or department separately from the pension application office. A pending certificate is not a pension approval or rejection."
    },
    {
      "title": "Pension is sanctioned but payment is not received",
      "response": "Check payment status with the disbursing authority using its secure official process. Sanction and bank credit are separate events."
    }
  ],
  "sourceHints": [
    "National Social Assistance Programme: https://nsap.nic.in/ — official programme information; check scheme coverage and State/UT implementation details.",
    "Department of Empowerment of Persons with Disabilities: https://depwd.gov.in/ — official disability-sector information and department notices.",
    "State/UT Social Welfare or Disability Empowerment Department — primary source for local pension application status, certification and grievance processes."
  ],
  "workflow": {
    "heading": "Prepare a pension status follow-up",
    "description": "This guide does not connect to a pension database or retrieve application/payment status. Record only broad, non-sensitive preparation details. Do not enter Aadhaar, disability certificates, bank account numbers, OTPs, passwords or full application references.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "district",
        "label": "District",
        "type": "text",
        "required": true,
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "scheme",
        "label": "Pension scheme name",
        "type": "text",
        "required": true,
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "applicationType",
        "label": "Application type",
        "type": "select",
        "required": true,
        "options": [
          "New application",
          "Renewal",
          "Correction",
          "Re-verification",
          "Payment follow-up"
        ],
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "status",
        "label": "Exact authority-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Submitted",
          "Pending at local office",
          "Document scrutiny",
          "Disability certification pending",
          "Eligibility review",
          "Sanctioned",
          "Payment processing",
          "Payment credited",
          "Returned / rejected",
          "Unknown"
        ],
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "statusDate",
        "label": "Date status was checked",
        "type": "date",
        "required": true
      },
      {
        "name": "followup",
        "label": "Next follow-up date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Confirm the current scheme notification and competent State/UT authority.",
      "Check the exact status through the authority's official secure portal or office.",
      "Ask which office owns the pending stage and what specific action is required.",
      "Use the official grievance/review route and keep references and documents private."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary scheme notifications and State/UT disability or social welfare authority sources. Record jurisdiction, exact URL, publication/effective date and last-verified date; never imply a live status integration.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect disability records, health data, Aadhaar, bank details, OTPs, passwords or complete application identifiers."
  }
};
