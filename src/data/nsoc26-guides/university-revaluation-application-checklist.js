export default {
  "id": "university-revaluation-application-checklist",
  "title": "Student Public University Revaluation Application Checklist",
  "summary": "Prepare a revaluation request using the correct academic cycle, subject rules and official fee source.",
  "focus": "Prepare a revaluation request using the correct academic cycle, subject rules and official fee source.",
  "jurisdictionNote": "Procedures, eligible papers, fees and deadlines are university- and examination-specific; no fee is assumed.",
  "steps": [
    {
      "title": "Identify university, programme, semester and examination session.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Read the current exam-cell notice and available review options.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check application window, per-paper fee and official payment route.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Confirm whether photocopy or inspection is a prerequisite.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Submit through the official portal and retain receipt.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Track the application and revised result through the exam channel.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record university and programme",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Identify semester and paper code",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Confirm correct review option",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Check application deadline",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Verify fee from current official notice",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save receipt and monitor result",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Notice lists scrutiny but not revaluation",
      "response": "Check university definitions; do not assume they are interchangeable."
    },
    {
      "title": "Application window appears closed",
      "response": "Ask the examination cell whether a notified extension applies."
    },
    {
      "title": "Payment is debited but application is missing",
      "response": "Use official payment reconciliation before paying again."
    }
  ],
  "sourceHints": [
    "Use the university examination branch, student portal and current circulars.",
    "Do not rely on old student-group screenshots for current deadlines."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "university",
        "label": "University name",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "session",
        "label": "Examination session",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "semester",
        "label": "Semester / year",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "reviewType",
        "label": "Review option",
        "type": "select",
        "required": true,
        "options": [
          "Revaluation",
          " Scrutiny",
          " Answer-script photocopy",
          " Recounting",
          " Unclear"
        ],
        "placeholder": ""
      },
      {
        "name": "noticeDate",
        "label": "Official notice date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Read the current notice for the correct session.",
      "Verify option, deadline and fee from official sources.",
      "Submit and retain the university acknowledgement."
    ]
  }
};
