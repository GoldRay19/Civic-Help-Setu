export default {
  "id": "municipal-birth-certificate-download-qr-verification",
  "title": "Public Municipal Birth Certificate Download and QR Verification Guide",
  "summary": "Find the correct birth-record portal and explain QR checks only where the issuing authority supports them.",
  "focus": "Find the correct birth-record portal and explain QR checks only where the issuing authority supports them.",
  "jurisdictionNote": "Birth records are managed by the local registrar or State/UT civil registration system. A QR code alone is not proof of validity.",
  "steps": [
    {
      "title": "Identify the local registrar or State/UT civil registration authority.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Open the certificate service from its official website.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Follow retrieval instructions privately; do not enter credentials here.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check whether the authority documents QR verification.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Inspect the QR destination domain before opening it.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Compare returned details and contact the registrar if they differ.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify issuing registrar and jurisdiction",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Open official certificate portal",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Check current download instructions",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Confirm QR verification is officially supported",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Inspect QR destination before opening",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Contact registrar for mismatches",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Certificate has no QR",
      "response": "Use the authority's published manual or online verification method; absence of QR is not by itself proof of invalidity."
    },
    {
      "title": "QR opens an unfamiliar site",
      "response": "Close it and confirm the domain through the registrar's official website."
    },
    {
      "title": "QR result differs",
      "response": "Stop and contact the registrar through its verified channel."
    }
  ],
  "sourceHints": [
    "Use the municipal registrar or State/UT civil registration portal.",
    "The National Government Services Portal helps discover services but does not itself validate a certificate."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / city / registrar",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "portal",
        "label": "Official certificate portal URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official source URL"
      },
      {
        "name": "qrStatus",
        "label": "QR verification status",
        "type": "select",
        "required": true,
        "options": [
          "Official QR supported",
          "No QR present",
          "Unrecognised destination",
          "Result mismatch",
          "Unsure"
        ],
        "placeholder": ""
      },
      {
        "name": "reviewDate",
        "label": "Date instructions checked",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm issuing registrar and download portal.",
      "Use QR only if the authority documents the feature.",
      "If destination or record is inconsistent, stop and contact the registrar."
    ],
    "qrVerification": {
      "heading": "Check a certificate QR image",
      "description": "If the issuing authority supports QR verification, upload a clear image or screenshot of the QR code. Decoding happens in this browser session only; the image is not uploaded. A decoded result is not proof of authenticity—confirm the destination with the registrar.",
      "privacyNote": "Do not upload a full certificate image if it contains personal details. Crop to the QR code only."
    }
  }
};
