export default {
  "id": "public-water-tanker-request-directory",
  "title": "Public Water Tanker Request Eligibility and Contact Directory",
  "summary": "Identify the local water-supply authority and prepare a tanker request without assuming availability.",
  "focus": "Identify the local water-supply authority and prepare a tanker request without assuming availability.",
  "jurisdictionNote": "Tanker requests may be handled by a municipal body, water board, rural supply department or district administration.",
  "steps": [
    {
      "title": "Identify the authority responsible for the locality.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check its official eligibility, priority and operating-hour notice.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Confirm the portal, helpline, ward office or control-room route.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Ask what minimum location details are required.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Record the acknowledgement and stated limitations.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Use the official escalation contact if the channel is unavailable.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Select State, district, city and ward",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Identify the water-supply authority",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Check current eligibility and priority rules",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Verify the official request channel",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Record request acknowledgement",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Note the date contacts were reviewed",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "No tanker service is listed",
      "response": "Ask the authority whether another department or ward channel is responsible."
    },
    {
      "title": "A private number promises delivery",
      "response": "Verify the number on an official government website before sharing details or paying."
    },
    {
      "title": "Shortage affects many areas",
      "response": "Check district or municipal advisories and designated control-room contacts."
    }
  ],
  "sourceHints": [
    "Use the municipal corporation, water board or rural water-supply department website.",
    "Check district notices for temporary arrangements; this guide is not a live availability feed."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district / city / ward",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "authority",
        "label": "Water-supply authority",
        "type": "text",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "locality",
        "label": "Affected locality or public landmark",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "eligibility",
        "label": "Eligibility information",
        "type": "select",
        "required": true,
        "options": [
          "Meets published criteria",
          " Does not meet criteria",
          " Criteria unclear"
        ],
        "placeholder": ""
      },
      {
        "name": "reviewed",
        "label": "Last contact review date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Verify the local authority and current policy.",
      "Use only the published request route.",
      "Report outdated directory details; do not assume supply availability."
    ]
  }
};
