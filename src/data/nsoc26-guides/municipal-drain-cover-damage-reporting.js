export default {
  "id": "municipal-drain-cover-damage-reporting",
  "title": "Public Municipal Drain Cover Damage Reporting Guide",
  "summary": "Prepare an urgent location-specific report for a missing, broken or unstable public drain cover.",
  "focus": "Prepare an urgent location-specific report for a missing, broken or unstable public drain cover.",
  "jurisdictionNote": "Drainage assets may belong to a municipality, sewerage board, development authority or road-owning agency.",
  "steps": [
    {
      "title": "Keep pedestrians and vehicles away where safe; do not approach the opening.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Identify road, locality, ward and nearest public landmark.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check the official municipal, sewerage or road-authority urgent channel.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Describe missing, cracked, displaced or unstable cover.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Submit minimum location details; photograph only if safe and requested.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "For immediate danger, contact the locally designated emergency service.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record locality, ward and public landmark",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Select drain-cover condition",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Identify responsible authority",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Use official urgent hazard channel",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Do not approach for photographs",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save acknowledgement and escalation details",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Drain opening is exposed on a busy road",
      "response": "Keep a safe distance and alert the designated emergency or road-safety authority."
    },
    {
      "title": "Cover is cracked but still in place",
      "response": "Describe visible instability; do not test or step on it."
    },
    {
      "title": "Road belongs to another agency",
      "response": "Ask for the correct agency and use its official channel."
    }
  ],
  "sourceHints": [
    "Use the municipal grievance and emergency maintenance directory.",
    "For sewerage assets, check water board; for highways, use the responsible road authority."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / city / ward",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "landmark",
        "label": "Nearest public landmark",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "condition",
        "label": "Drain cover condition",
        "type": "select",
        "required": true,
        "options": [
          "Missing or open",
          " Broken or cracked",
          " Displaced",
          " Unstable",
          " Other"
        ],
        "placeholder": ""
      },
      {
        "name": "urgency",
        "label": "Immediate public hazard",
        "type": "select",
        "required": true,
        "options": [
          "Yes",
          " No",
          " Unsure"
        ],
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Keep away from the hazard and do not approach for a photo.",
      "Contact the verified urgent channel.",
      "Retain the reference and escalate if the hazard remains."
    ]
  }
};
