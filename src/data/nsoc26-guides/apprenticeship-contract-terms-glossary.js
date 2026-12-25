export default {
  "id": "apprenticeship-contract-terms-glossary",
  "title": "Student Apprenticeship Contract Terms Plain-Language Glossary",
  "summary": "Explain common apprenticeship terms so students know what to clarify before accepting an offer.",
  "focus": "Explain common apprenticeship terms so students know what to clarify before accepting an offer.",
  "jurisdictionNote": "Terms depend on scheme, trade, establishment and governing rules. This glossary is educational, not legal advice.",
  "steps": [
    {
      "title": "Identify the scheme, trade, establishment and contract version.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Read clauses affecting duration, stipend, attendance and exit.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Compare the agreement with official scheme rules.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Ask the establishment to explain unclear clauses in writing.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check assessment, leave, safety and completion records.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Keep the signed agreement private and secure.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify scheme and trade",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Check duration and start/end conditions",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Understand stipend schedule and deductions",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Review attendance and leave rules",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Check assessment and safety obligations",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Confirm completion certificate and grievance contact",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Stipend wording is unclear",
      "response": "Ask for the applicable rule and payment schedule in writing."
    },
    {
      "title": "Agreement mentions a bond or exit charge",
      "response": "Do not assume validity; consult official scheme support or a qualified adviser."
    },
    {
      "title": "Portal differs from signed agreement",
      "response": "Ask the establishment and authority to reconcile the record."
    }
  ],
  "sourceHints": [
    "Use the official Apprenticeship India portal and relevant ministry guidance.",
    "Check current apprenticeship legislation and rules through official publications."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "scheme",
        "label": "Apprenticeship scheme",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "trade",
        "label": "Trade or training role",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "term",
        "label": "Term to clarify",
        "type": "select",
        "required": true,
        "options": [
          "Duration",
          " Stipend",
          " Attendance",
          " Leave",
          " Assessment",
          " Safety",
          " Exit",
          " Completion certificate",
          " Other"
        ],
        "placeholder": ""
      },
      {
        "name": "question",
        "label": "Question for establishment",
        "type": "textarea",
        "required": true,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Locate official scheme guidance.",
      "Request a written explanation of unclear clauses.",
      "Seek qualified advice for a legal dispute."
    ]
  }
};
