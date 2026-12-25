export default {
  "id": "government-bus-pass-fee-verification",
  "title": "Public Government Bus Pass Application Fee Verification Guide",
  "summary": "Check a bus-pass fee demand against the current transport authority notice before paying, and keep a clear record of the payment channel and receipt.",
  "focus": "Separates application charges, card or smart-card costs, renewal fees, concessions and refundable deposits. No fixed amount is assumed because rates differ by State, operator, pass category and validity period.",
  "jurisdictionNote": "Bus-pass fees are set by the relevant State transport department, transport corporation, city transit agency or authorised operator. Concession eligibility, service charges, card deposits and renewal rules must be checked against the current local notification.",
  "steps": [
    {
      "title": "Identify the issuing transport authority and pass category.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Open the authority's official fare, pass or citizen-service notice.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Compare the requested amount with the published fee components and validity period.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Confirm the payment channel is operated or authorised by the transport agency.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Pay only through the verified channel and retain the receipt or transaction reference.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "If the amount differs, request a written fee breakup and use the authority's grievance route.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record State, city and transport operator",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Select pass type and validity period",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Locate the current official fee schedule",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Separate base fee, card charge, service charge and deposit",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Verify payment URL or counter authorisation",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Save the official receipt and discrepancy acknowledgement",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Fee shown online differs from counter demand",
      "response": "Ask for the current circular number, effective date and an itemised written breakup before paying."
    },
    {
      "title": "Agent requests cash without receipt",
      "response": "Do not treat an agent's statement as proof of an authorised fee; confirm with the operator's official counter or portal."
    },
    {
      "title": "A renewal amount appears higher",
      "response": "Check whether validity, route coverage, replacement-card or late-renewal rules changed."
    }
  ],
  "sourceHints": [
    "Ministry of Road Transport and Highways: https://morth.nic.in/",
    "Use the State transport department or transport corporation website for the applicable fare and pass notification."
  ],
  "workflow": {
    "heading": "Build a safe preparation record",
    "description": "Complete the details you know. This stays in the current page session; it does not contact an authority or submit an application.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / city / transport authority",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "passType",
        "label": "Pass category",
        "type": "select",
        "required": true,
        "options": [
          "Student",
          "Senior citizen",
          "Person with disability",
          "General commuter",
          "Other / not sure"
        ],
        "placeholder": ""
      },
      {
        "name": "validity",
        "label": "Requested validity",
        "type": "select",
        "required": true,
        "options": [
          "Monthly",
          "Quarterly",
          "Annual",
          "Other / not sure"
        ],
        "placeholder": ""
      },
      {
        "name": "quotedFee",
        "label": "Amount quoted (optional)",
        "type": "number",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "feeNotice",
        "label": "Official fee notice URL (optional)",
        "type": "url",
        "required": false,
        "placeholder": "https:// official source URL"
      }
    ],
    "nextSteps": [
      "Compare the exact pass category and validity period, not a similar pass.",
      "Check the notice's effective date and issuing authority.",
      "Keep the receipt; never share OTPs, card PINs or full payment credentials."
    ]
  }
};
