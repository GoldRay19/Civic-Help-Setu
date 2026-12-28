export default {
  "id": "6983",
  "title": "[NSOC26][level2][feature] Driving Licence Address Change and Document Checklist",
  "summary": "Help licence holders prepare an address-change request by identifying the issuing licensing authority, checking Sarathi's current service flow and confirming accepted address evidence.",
  "focus": "Address-change procedure, proof requirements, fees, biometrics and appointment availability vary by State/UT and licensing authority. The guide does not change a licence record or guarantee approval.",
  "jurisdictionNote": "Confirm the licensing authority that issued the licence and the current State/UT Sarathi workflow. A move across jurisdictions may involve additional steps; use the official instructions for the specific case.",
  "steps": [
    {
      "title": "Identify the correct licensing authority",
      "detail": "Identify the issuing State/UT licensing authority and licence category from the existing driving licence. Do not enter the licence number into this guide."
    },
    {
      "title": "Open the official transport service",
      "detail": "Open the official Sarathi/Parivahan service and select the relevant driving-licence service. Confirm that address change is available for the issuing authority and applicant's case."
    },
    {
      "title": "Confirm the case-specific document rules",
      "detail": "Read the current address-proof list and confirm whether the authority requires a new address within the same jurisdiction or a transfer between jurisdictions."
    },
    {
      "title": "Check the submission and appointment channel",
      "detail": "Check whether the service requires an online application, appointment, document upload, fee payment or an in-person visit. Use only the official portal for any secure transaction."
    },
    {
      "title": "Prepare documents safely",
      "detail": "Prepare only the accepted address evidence and supporting documents requested by the authority. Do not upload identity documents or disclose OTPs in this guide."
    },
    {
      "title": "Submit and verify the updated record",
      "detail": "Submit through the official channel, retain the acknowledgement and track the request. Verify the updated licence record using the authority's official service before relying on it."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Issuing licensing authority and State/UT identified",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-2",
      "label": "Current Sarathi address-change service checked",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-3",
      "label": "Same-jurisdiction or inter-jurisdiction move clarified",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-4",
      "label": "Accepted address proof and supporting records confirmed",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-5",
      "label": "Appointment, fee and in-person requirements checked",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-6",
      "label": "Official application acknowledgement retained",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-7",
      "label": "Follow-up route and status channel identified",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    },
    {
      "id": "check-8",
      "label": "Updated licence record verified through official service",
      "detail": "Confirm with the current registering/licensing authority; do not enter vehicle or licence identifiers in this guide."
    }
  ],
  "scenarios": [
    {
      "title": "Address change crosses State/UT boundary",
      "response": "Ask both the issuing and receiving licensing authorities whether a transfer or additional verification is required. Follow the specific official workflow."
    },
    {
      "title": "Address proof is not in the applicant's name",
      "response": "Check the authority's current accepted alternatives and relationship evidence. Do not submit misleading or altered documents."
    },
    {
      "title": "Application asks for an in-person appointment",
      "response": "Use only the appointment link provided by the official Sarathi service and retain the confirmation; availability may change."
    }
  ],
  "sourceHints": [
    "Sarathi: https://sarathi.parivahan.gov.in/ — official driving-licence services; check the current address-change workflow for the issuing authority.",
    "Parivahan: https://parivahan.gov.in/ — national transport portal and State/UT transport links.",
    "State/UT Transport Department or licensing authority — primary source for address-proof, appointment and inter-jurisdiction requirements."
  ],
  "workflow": {
    "heading": "Prepare a vehicle-document service request",
    "description": "This guide does not access Vahan/Sarathi records, submit a request, pay a fee or issue a vehicle document. Use the official portal directly. Do not enter registration numbers, licence numbers, chassis/engine numbers, OTPs or passwords here.",
    "fields": [
      {
        "name": "state",
        "label": "Issuing State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "licensingAuthority",
        "label": "Licensing authority / RTO",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "moveType",
        "label": "Address change type",
        "type": "select",
        "required": true,
        "options": [
          "Within same jurisdiction",
          "Within same State/UT, different RTO",
          "Across State/UT",
          "Correction of existing address",
          "Not sure"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "proof",
        "label": "Address proof available (type only)",
        "type": "text",
        "required": false,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "serviceStatus",
        "label": "Official service availability",
        "type": "select",
        "required": true,
        "options": [
          "Available online",
          "Appointment required",
          "Counter process required",
          "Not checked / unclear"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "applicationDate",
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
          "Appointment pending",
          "Under review",
          "Updated",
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
