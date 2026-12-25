export default {
  "id": "municipal-property-tax-receipt-download",
  "title": "Public Municipal Property Tax Receipt Download Guide",
  "summary": "Locate a municipal tax receipt and troubleshoot common download or display problems without collecting credentials.",
  "focus": "Locate a municipal tax receipt and troubleshoot common download or display problems without collecting credentials.",
  "jurisdictionNote": "Portals and receipt formats vary by municipality; some areas use a development authority or authorised portal.",
  "steps": [
    {
      "title": "Identify the authority that issued the tax demand or accepted payment.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Open the receipt service from its official website.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Follow the portal's retrieval instructions privately.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check assessment period, payment date, amount and receipt number.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "If missing, review payment history before paying again.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Contact the tax office through its verified channel if details mismatch.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Confirm the municipal tax authority",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Open the receipt service from its official site",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Review official receipt retrieval instructions",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Check assessment year and payment date",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Compare amount and receipt reference",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save the helpdesk acknowledgement",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Payment succeeded but PDF is missing",
      "response": "Check payment history and published processing time before retrying payment."
    },
    {
      "title": "Receipt has wrong assessment period",
      "response": "Ask the tax office for correction guidance using the receipt reference."
    },
    {
      "title": "Download button fails",
      "response": "Follow official browser guidance or contact the portal helpdesk."
    }
  ],
  "sourceHints": [
    "Use the official municipal property-tax portal.",
    "If a development authority manages the service, verify the link on its official site."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "authority",
        "label": "Municipality / tax authority",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "period",
        "label": "Assessment or financial year",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "receiptStatus",
        "label": "Receipt status",
        "type": "select",
        "required": true,
        "options": [
          "Downloaded",
          " Payment shown but receipt missing",
          " Details incorrect",
          " Portal unavailable",
          " Unsure"
        ],
        "placeholder": ""
      },
      {
        "name": "reference",
        "label": "Non-sensitive transaction reference",
        "type": "text",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Open the portal from the responsible authority's website.",
      "Compare the downloaded receipt with payment history.",
      "Contact the tax office if the receipt is missing or incorrect."
    ]
  }
};
