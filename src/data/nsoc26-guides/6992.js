export default {
  "id": "6992",
  "title": "[NSOC26][level2][feature] Widow Pension Application Document Checklist",
  "summary": "Help applicants prepare a widow-pension enquiry by identifying the exact scheme and State/UT authority, checking the current official document list and organising a private application checklist.",
  "focus": "Scheme names, eligibility, family-status evidence, income conditions, age rules and documents differ by State/UT and programme. The guide does not decide eligibility or collect personal documents.",
  "jurisdictionNote": "Confirm whether the application is under NSAP or a State/UT widow pension scheme and follow the current notification of the competent department. Do not assume the same rules apply nationally.",
  "steps": [
    {
      "title": "Identify scheme and jurisdiction",
      "detail": "Identify the State/UT, district and exact widow-pension scheme. Check whether the scheme is central, State/UT or locally administered."
    },
    {
      "title": "Locate the responsible application channel",
      "detail": "Open the current official scheme notification and identify the administering department, application channel and eligibility criteria. Record the notification date and jurisdiction."
    },
    {
      "title": "Interpret the exact status stage",
      "detail": "Read the current document checklist directly from the authority. Requirements may include identity, residence, age, income, bank or family-status evidence, but do not assume any item is universally required."
    },
    {
      "title": "Resolve a documented requirement",
      "detail": "Ask the local office or official portal which documents are accepted, whether originals must be shown and whether certified copies or alternatives are permitted."
    },
    {
      "title": "Escalate through an official channel",
      "detail": "Submit only through the authorised portal or office. Never upload documents to this guide or share OTPs, bank credentials or full identity numbers with an intermediary."
    },
    {
      "title": "Retain a safe follow-up record",
      "detail": "Retain the dated acknowledgement privately and follow up using the scheme's published application-status or grievance route. Request a written reason if the application is returned or refused."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Exact scheme and administering authority identified",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-2",
      "label": "Current State/UT notification located and dated",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-3",
      "label": "Eligibility conditions reviewed from official source",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-4",
      "label": "Current document list obtained from competent office",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-5",
      "label": "Accepted document formats and alternatives confirmed",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-6",
      "label": "Official application channel and helpdesk identified",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement/reference stored privately",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    },
    {
      "id": "check-8",
      "label": "Follow-up and appeal/grievance route checked",
      "detail": "Confirm this with the responsible authority; never enter full identifiers or upload personal records here."
    }
  ],
  "scenarios": [
    {
      "title": "Applicant is unsure which pension scheme applies",
      "response": "Contact the State/UT social welfare or district authority and ask which scheme covers the applicant's location and circumstances. Do not submit to multiple schemes based on assumptions."
    },
    {
      "title": "A listed document is unavailable",
      "response": "Ask the competent office whether an officially accepted alternative or later submission is permitted. Do not create, alter or purchase documents."
    },
    {
      "title": "Application is returned without a clear reason",
      "response": "Request the exact deficiency and the applicable official instruction in writing, then use the published correction or grievance channel."
    }
  ],
  "sourceHints": [
    "National Social Assistance Programme: https://nsap.nic.in/ — official NSAP scheme information; confirm whether the applicant and local implementation are covered.",
    "Ministry of Rural Development: https://rural.gov.in/ — central rural development information and official programme references.",
    "State/UT Social Welfare, Women and Child Development or district administration website — use the current local scheme notification as the primary source."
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
        "label": "Exact pension scheme name",
        "type": "text",
        "required": true,
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "authority",
        "label": "Administering authority",
        "type": "text",
        "required": false,
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "documentGap",
        "label": "Document or requirement needing clarification",
        "type": "text",
        "required": false,
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
      },
      {
        "name": "applicationDate",
        "label": "Application date (if submitted)",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "Authority-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not started",
          "Eligibility enquiry",
          "Documents being prepared",
          "Submitted",
          "Acknowledged",
          "Deficiency raised",
          "Under review",
          "Approved",
          "Rejected / returned",
          "Unknown"
        ],
        "placeholder": "Do not enter full application IDs or sensitive identifiers"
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
