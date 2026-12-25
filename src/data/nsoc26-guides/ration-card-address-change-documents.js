export default {
  "id": "ration-card-address-change-documents",
  "title": "Public Ration Card Address Change Document Checklist",
  "summary": "Prepare a ration-card address-change request by checking household movement, local jurisdiction and the current food department document list.",
  "focus": "Separates within-state address correction from inter-district or interstate movement and portability. Required documents vary; this checklist does not guarantee approval.",
  "jurisdictionNote": "Ration-card administration is handled by State/UT food and civil supplies departments. Address-change procedures, proof requirements and whether a new application or member update is needed vary by State and household circumstances.",
  "steps": [
    {
      "title": "Identify the current and new State, district and local ration office.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Check whether the request is a correction, intra-state move or interstate relocation.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Open the State food department's official address-change instructions.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Confirm accepted address proof and whether originals or self-attested copies are needed.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Submit only through the official portal or designated office.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Keep the acknowledgement and check the official status channel.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Classify the address change type",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Identify current and destination jurisdiction",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Check current State food department instructions",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Verify accepted address proof",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Check household member and existing card update rules",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Save acknowledgement and status reference",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Moving to another district in the same State",
      "response": "Check whether the card record is transferred or updated by the destination office."
    },
    {
      "title": "Moving to another State",
      "response": "Check destination State enrolment and portability rules; do not assume the card record automatically migrates."
    },
    {
      "title": "Address proof is not in the applicant's name",
      "response": "Ask the department which alternate proofs or household relationship evidence it accepts."
    }
  ],
  "sourceHints": [
    "Department of Food and Public Distribution: https://dfpd.gov.in/",
    "Use the State/UT Food and Civil Supplies Department portal for local ration-card modification instructions."
  ],
  "workflow": {
    "heading": "Build a safe preparation record",
    "description": "Complete the details you know. This stays in the current page session; it does not contact an authority or submit an application.",
    "fields": [
      {
        "name": "state",
        "label": "State / Union Territory",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "moveType",
        "label": "Movement type",
        "type": "select",
        "required": true,
        "options": [
          "Within same locality",
          "Within same district",
          "Different district, same State",
          "Interstate move",
          "Correction only"
        ],
        "placeholder": ""
      },
      {
        "name": "destinationDistrict",
        "label": "Destination district / locality",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "proofType",
        "label": "Available address proof (type only)",
        "type": "text",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "portalUrl",
        "label": "Official department instruction URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official source URL"
      }
    ],
    "nextSteps": [
      "Never enter a ration-card number, Aadhaar number or OTP in this workspace.",
      "Check whether the department requires cancellation, transfer or a household update.",
      "Use the official acknowledgement channel to track the request."
    ]
  }
};
