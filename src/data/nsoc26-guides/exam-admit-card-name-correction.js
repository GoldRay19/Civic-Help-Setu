export default {
  "id": "exam-admit-card-name-correction",
  "title": "Student Public Exam Admit Card Name Correction Guide",
  "summary": "Distinguish a correction from a reissue and locate the examination authority's current correction window.",
  "focus": "Distinguish a correction from a reissue and locate the examination authority's current correction window.",
  "jurisdictionNote": "Rules depend on the examination board, university or test administrator and the specific exam cycle.",
  "steps": [
    {
      "title": "Identify the exam authority, exam name and current cycle.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Compare the admit card with the accepted registration or school record.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Read the current correction notice and deadline.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check whether the request is a correction or a separate reissue.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Ask the institution which evidence and approval route applies.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Retain the request reference and verify any revised admit card.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record exam authority and exam name",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Select the current examination cycle",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Identify the incorrect field",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Check the official correction deadline",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Confirm whether institution verification is needed",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save the acknowledgement and revised card",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Only a spelling typo appears",
      "response": "Use the current notice and check which fields may be corrected."
    },
    {
      "title": "Correction window has closed",
      "response": "Ask the official helpdesk whether any notified extension or alternate route exists."
    },
    {
      "title": "A revised card is needed",
      "response": "Check whether it is issued automatically or must be downloaded again."
    }
  ],
  "sourceHints": [
    "Use the examination board, university or test administrator's current official notice.",
    "For school-board exams, confirm whether the school must initiate the correction."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "authority",
        "label": "Exam authority / board",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "cycle",
        "label": "Examination cycle",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "errorType",
        "label": "Incorrect field",
        "type": "select",
        "required": true,
        "options": [
          "Name spelling",
          " Date of birth",
          " Parent or guardian name",
          " Other detail",
          " Unsure"
        ],
        "placeholder": ""
      },
      {
        "name": "window",
        "label": "Correction window status",
        "type": "select",
        "required": true,
        "options": [
          "Open per official notice",
          " Closed per official notice",
          " Not announced",
          " Unable to verify"
        ],
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Check the current-cycle notice.",
      "Ask the authority which evidence is accepted; do not upload documents here.",
      "Submit through the official channel and verify the revised card."
    ]
  }
};
