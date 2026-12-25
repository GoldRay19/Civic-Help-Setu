export default {
  "id": "public-park-play-area-equipment-repair-request",
  "title": "Public Park Children Play Area Equipment Repair Request Guide",
  "summary": "Report damaged play equipment while protecting children's privacy and avoiding unsafe contact with the equipment.",
  "focus": "Report damaged play equipment while protecting children's privacy and avoiding unsafe contact with the equipment.",
  "jurisdictionNote": "Parks may be managed by a municipality, development authority, horticulture department or other local agency.",
  "steps": [
    {
      "title": "Identify the park by public name or entrance landmark.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Choose the equipment and describe the visible defect.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check the park operator's official maintenance channel.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Photograph equipment only if allowed; exclude children and identifying details.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Submit minimum location and hazard details.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "For immediate injury risk, alert park staff or the authority directly.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record park name and public landmark",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Select equipment category",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Describe damage and hazard",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Identify park operator",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Review photo for child-identifying details",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save report acknowledgement",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Equipment has sharp parts",
      "response": "Keep children away and alert on-site staff or the urgent safety channel."
    },
    {
      "title": "Park operator is unclear",
      "response": "Check park signage or the official municipal directory."
    },
    {
      "title": "No update arrives",
      "response": "Use the complaint reference with the published follow-up process."
    }
  ],
  "sourceHints": [
    "Use municipal parks, horticulture or development authority websites.",
    "Do not upload images identifying children, schools or routines."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "park",
        "label": "Park name / public landmark",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "equipment",
        "label": "Equipment affected",
        "type": "select",
        "required": true,
        "options": [
          "Swing",
          " Slide",
          " Climbing frame",
          " See-saw",
          " Fitness equipment",
          " Safety surface",
          " Other"
        ],
        "placeholder": ""
      },
      {
        "name": "condition",
        "label": "Condition",
        "type": "select",
        "required": true,
        "options": [
          "Broken",
          " Loose or unstable",
          " Sharp part",
          " Missing component",
          " Surface damage"
        ],
        "placeholder": ""
      },
      {
        "name": "authority",
        "label": "Park operator",
        "type": "text",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Keep children away from unsafe equipment.",
      "Submit to the verified park operator.",
      "Retain the acknowledgement and follow up officially."
    ]
  }
};
