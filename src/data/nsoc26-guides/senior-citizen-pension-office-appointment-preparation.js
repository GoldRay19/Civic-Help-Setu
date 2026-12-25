export default {
  "id": "senior-citizen-pension-office-appointment-preparation",
  "title": "Senior Citizen Public Pension Office Appointment Preparation Guide",
  "summary": "Prepare for a pension-office visit with a source-linked document checklist, questions and follow-up record.",
  "focus": "Prepare for a pension-office visit with a source-linked document checklist, questions and follow-up record.",
  "jurisdictionNote": "Pension schemes may be administered by Central, State, local or departmental authorities; appointment rules vary.",
  "steps": [
    {
      "title": "Identify the scheme and administering office.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check official appointment instructions, office hours and walk-in rules.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Review the published document list and carry only required items.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Prepare questions about status, life certificate, correction or payment delay.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Request an acknowledgement for any submission.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Use a representative only where official rules permit.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record scheme and administering authority",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Verify correct office and appointment rule",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Check hours and accessibility",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Review official document list",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Prepare questions and contact preference",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Request acknowledgement and follow-up date",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Appointment booking is unavailable",
      "response": "Check official walk-in instructions or contact the listed office; do not pay an intermediary."
    },
    {
      "title": "A document is missing",
      "response": "Ask whether an alternative or later submission is allowed."
    },
    {
      "title": "Pension record needs correction",
      "response": "Use the official correction or grievance route and request a receipt."
    }
  ],
  "sourceHints": [
    "Use the State social-welfare or pension department website for State schemes.",
    "For Central matters, identify the relevant department and official pensioner portal."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "scheme",
        "label": "Pension scheme / department",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "office",
        "label": "Office or district",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "purpose",
        "label": "Appointment purpose",
        "type": "select",
        "required": true,
        "options": [
          "New application",
          " Status enquiry",
          " Record correction",
          " Life certificate",
          " Payment issue",
          " Grievance"
        ],
        "placeholder": ""
      },
      {
        "name": "appointment",
        "label": "Appointment date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm scheme and office from official sources.",
      "Carry only documents listed by the authority.",
      "Record acknowledgement and follow the official escalation route."
    ]
  }
};
