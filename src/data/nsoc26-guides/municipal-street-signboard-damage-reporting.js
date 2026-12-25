export default {
  "id": "municipal-street-signboard-damage-reporting",
  "title": "Public Municipal Street Name Signboard Damage Reporting Guide",
  "summary": "Report missing, damaged or unreadable public street signs with locality, landmark and safe photo guidance.",
  "focus": "Report missing, damaged or unreadable public street signs with locality, landmark and safe photo guidance.",
  "jurisdictionNote": "Street signs may be maintained by a municipality, panchayat, development authority or road agency. Confirm the owner for the exact road.",
  "steps": [
    {
      "title": "Identify locality, ward and nearest public landmark.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Classify the sign as missing, bent, faded, obstructed or fallen.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Confirm which authority owns or maintains the road.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Use its official complaint form, helpline or ward office.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Photograph only the sign and public context if permitted; exclude faces and number plates.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Keep the acknowledgement and use the published escalation route.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record State, city, ward and locality",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Add a public landmark or road junction",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Choose the signboard condition",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Check the road-owning authority",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Review any photo for personal details",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save the complaint acknowledgement",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Board is missing",
      "response": "Report the road segment and nearby landmark; do not guess an uncertain street name."
    },
    {
      "title": "Sign is unreadable",
      "response": "Describe fading or obstruction and attach a safe photo only if the portal permits."
    },
    {
      "title": "No complaint link is visible",
      "response": "Contact the ward office using details published on the authority's official website."
    }
  ],
  "sourceHints": [
    "Use the municipal corporation, municipality or panchayat website for ward-level channels.",
    "If a separate road authority maintains the road, use its official reporting route."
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
        "label": "Signboard condition",
        "type": "select",
        "required": true,
        "options": [
          "Missing",
          " Damaged or bent",
          " Faded or unreadable",
          " Obstructed",
          " Unsafe or fallen",
          " Other / unsure"
        ],
        "placeholder": ""
      },
      {
        "name": "roadOwner",
        "label": "Road-owning authority",
        "type": "text",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm the responsible authority.",
      "Submit only the minimum location and condition details.",
      "Keep the acknowledgement and follow the official escalation process."
    ]
  }
};
