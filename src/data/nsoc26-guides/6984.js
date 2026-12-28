export default {
  "id": "6984",
  "title": "[NSOC26][level2][feature] Vehicle Registration Certificate Duplicate Application Guide",
  "summary": "Help vehicle owners prepare a duplicate Registration Certificate request by identifying the registering authority, checking the official Parivahan process and organising required evidence.",
  "focus": "Duplicate RC procedure, fees, supporting evidence and availability of digital services depend on the vehicle's registering authority, State/UT and current Parivahan workflow. This guide does not retrieve vehicle records or issue an RC.",
  "jurisdictionNote": "Confirm the registering authority (RTO/DTO), vehicle class, State/UT and current official process. Lost, damaged, stolen or unreadable RC cases may require different documents or police records.",
  "steps": [
    {
      "title": "Identify the correct licensing authority",
      "detail": "Identify the vehicle's registering State/UT and registering authority from the existing RC or official vehicle record. Keep the registration number private."
    },
    {
      "title": "Open the official transport service",
      "detail": "Open the official Parivahan/Vahan service and check whether the selected vehicle and registering authority support the duplicate-RC request online."
    },
    {
      "title": "Confirm the case-specific document rules",
      "detail": "Read the current authority instructions for the reason (lost, stolen, damaged or unreadable), any police report/complaint requirement, document evidence, fee and inspection step."
    },
    {
      "title": "Check the submission and appointment channel",
      "detail": "Confirm whether the application must be completed online, at the RTO/DTO counter or through an authorised service channel. Do not use an agent who asks for OTPs or passwords."
    },
    {
      "title": "Prepare documents safely",
      "detail": "Submit the request through the official channel and retain the acknowledgement and payment receipt privately. The guide does not submit or pay on the user's behalf."
    },
    {
      "title": "Submit and verify the updated record",
      "detail": "Track the request using the official portal or registering authority and follow up if a document, inspection or correction is requested. Verify the issued certificate before relying on it."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Registering State/UT and RTO/DTO identified",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-2",
      "label": "Current duplicate-RC service availability checked",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-3",
      "label": "Reason for duplicate request identified",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-4",
      "label": "Official evidence and police-report requirements confirmed",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-5",
      "label": "Current fee and inspection requirements checked",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-6",
      "label": "Official submission channel confirmed",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement and receipt retained privately",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-8",
      "label": "Issued RC details checked through official service",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    }
  ],
  "scenarios": [
    {
      "title": "RC was lost or stolen",
      "response": "Ask the registering authority whether a police report or other declaration is required for the specific case. Follow the current official instructions and keep the report private."
    },
    {
      "title": "RC is damaged or unreadable",
      "response": "Check whether the authority requires surrender or inspection of the damaged document and how to proceed if it cannot be presented."
    },
    {
      "title": "Online service is unavailable for the vehicle",
      "response": "Use the registering authority's published counter process and obtain a dated acknowledgement; do not assume the online portal supports every vehicle or jurisdiction."
    }
  ],
  "sourceHints": [
    "Parivahan: https://parivahan.gov.in/ — official transport services and links to Vahan vehicle-related services.",
    "Vahan Citizen Services: https://vahan.parivahan.gov.in/ — use the current service menu and confirm availability for the registering authority.",
    "State/UT Transport Department or registering RTO/DTO — primary source for local duplicate-RC requirements, fees and exceptions."
  ],
  "workflow": {
    "heading": "Prepare a vehicle-document service request",
    "description": "This guide does not access Vahan/Sarathi records, submit a request, pay a fee or issue a vehicle document. Use the official portal directly. Do not enter registration numbers, licence numbers, chassis/engine numbers, OTPs or passwords here.",
    "fields": [
      {
        "name": "state",
        "label": "Registering State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "rto",
        "label": "Registering RTO / DTO",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "vehicleClass",
        "label": "Vehicle class",
        "type": "select",
        "required": true,
        "options": [
          "Two-wheeler",
          "Private car",
          "Transport vehicle",
          "Other / confirm"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "reason",
        "label": "Reason for duplicate RC",
        "type": "select",
        "required": true,
        "options": [
          "Lost",
          "Stolen",
          "Damaged",
          "Unreadable",
          "Other"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "serviceAvailability",
        "label": "Official online service available?",
        "type": "select",
        "required": true,
        "options": [
          "Yes, shown for this vehicle",
          "No, counter process required",
          "Not checked / unclear"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "requestDate",
        "label": "Application date",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "Authority-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not started",
          "Submitted",
          "Acknowledged",
          "Documents requested",
          "Inspection pending",
          "Under review",
          "Issued",
          "Returned / rejected"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      }
    ],
    "nextSteps": [
      "Confirm the issuing authority and the exact service for the vehicle/licence.",
      "Check current State/UT rules and portal availability before preparing documents.",
      "Submit only through the official Parivahan/Sarathi or RTO/licensing authority channel.",
      "Retain acknowledgement privately and verify the resulting record through the official service."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary Parivahan/Vahan/Sarathi and State/UT transport authority sources. Record jurisdiction, exact URL, publication/effective date and last-verified date; do not claim live record access.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect vehicle identifiers, licence numbers, chassis/engine numbers, identity records, OTPs or passwords."
  }
};
