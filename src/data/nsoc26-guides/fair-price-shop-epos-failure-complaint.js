export default {
  "id": "fair-price-shop-epos-failure-complaint",
  "title": "Public Government Fair Price Shop e-POS Failure Complaint Guide",
  "summary": "Distinguish network, authentication, device and stock problems and locate the official grievance route.",
  "focus": "Distinguish network, authentication, device and stock problems and locate the official grievance route.",
  "jurisdictionNote": "Fair price shop operations are administered by State/UT food departments; exception handling and escalation differ by jurisdiction.",
  "steps": [
    {
      "title": "Identify State food department and shop locality or public shop code.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Classify connectivity, authentication, device, stock or transaction issue.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Ask for the official error explanation without sharing OTP or PIN.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check the State's published exception and grievance procedure.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Submit minimum incident details through the verified channel.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Retain reference and follow published escalation.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify State food department and shop locality",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Classify the e-POS issue",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Note incident date and visit time",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Never share OTP, PIN or biometric secrets",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Verify official grievance channel",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save complaint acknowledgement",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Device shows a network error",
      "response": "Check the department's retry or exception process; do not repeatedly disclose credentials."
    },
    {
      "title": "Authentication fails",
      "response": "Use the official exception process and never share OTPs or PINs."
    },
    {
      "title": "Stock is unavailable",
      "response": "Use the stock or allocation grievance route, distinct from device failure."
    }
  ],
  "sourceHints": [
    "Use the State/UT food and civil supplies portal for grievance contacts.",
    "Central food department guidance may help; State procedure controls local complaints."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "issue",
        "label": "Failure type",
        "type": "select",
        "required": true,
        "options": [
          "Network",
          " Authentication",
          " Device error",
          " Stock unavailable",
          " Transaction unclear",
          " Other"
        ],
        "placeholder": ""
      },
      {
        "name": "shop",
        "label": "Shop locality or public code",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "incidentDate",
        "label": "Incident date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Classify the issue accurately.",
      "Never disclose OTPs, PINs, passwords or biometric secrets.",
      "Submit through verified State food department channel."
    ]
  }
};
