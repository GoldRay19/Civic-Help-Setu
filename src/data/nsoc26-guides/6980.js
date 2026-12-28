export default {
  "id": "6980",
  "title": "[NSOC26][level2][feature] Water Connection Transfer and Consumer Detail Update",
  "summary": "Help consumers prepare a water-connection ownership/occupancy transfer or consumer-detail correction by identifying the local water utility and checking its current official process.",
  "focus": "Water utility ownership transfer, name correction, occupancy evidence, meter reading, dues and fees vary by municipality, water board and service area. The guide does not access or change a consumer account.",
  "jurisdictionNote": "Confirm whether the service is managed by a municipal body, water board, development authority, cantonment or other local utility. Requirements and online availability vary by jurisdiction and connection type.",
  "steps": [
    {
      "title": "Identify the utility and service area",
      "detail": "Identify the water supplier and service area from the bill, meter notice or official local-government directory. Keep the consumer number and full address private."
    },
    {
      "title": "Select the correct request type",
      "detail": "Confirm whether the request is a transfer after sale/inheritance/tenancy, a correction of consumer details or another service change. Different routes may apply."
    },
    {
      "title": "Read the official application process",
      "detail": "Open the utility's official website or service portal and locate the current consumer-name/ownership update instructions for the exact connection category."
    },
    {
      "title": "Confirm technical and document requirements",
      "detail": "Ask the utility which proof of ownership, occupancy, relationship, succession, no-dues or meter reading is required. Do not assume all listed evidence is mandatory in every case."
    },
    {
      "title": "Submit and pay only through official channels",
      "detail": "Submit the request only through the official portal or utility office and retain the acknowledgement, meter reading and any fee receipt privately. Do not enter account numbers or upload documents to this guide."
    },
    {
      "title": "Track and verify the result",
      "detail": "Check whether the utility has updated the consumer record and billing contact. If a mismatch remains, use its published grievance route with the private application reference."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Water supplier and service area identified",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-2",
      "label": "Request type (transfer/correction) selected",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-3",
      "label": "Current utility procedure for connection type located",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-4",
      "label": "Accepted ownership/occupancy/relationship evidence confirmed",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-5",
      "label": "Meter reading and dues requirements checked",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-6",
      "label": "Official submission channel and any fee verified",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement and receipt retained privately",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-8",
      "label": "Updated consumer record and next bill checked",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    }
  ],
  "scenarios": [
    {
      "title": "Connection is in a deceased person's name",
      "response": "Ask the utility for its official succession/legal-heir transfer process and accepted evidence. Do not assume a simple name correction is sufficient."
    },
    {
      "title": "Tenant requests a consumer detail update",
      "response": "Confirm whether the utility permits tenant contact changes or requires the owner/registered consumer to apply."
    },
    {
      "title": "Utility account has outstanding dues",
      "response": "Ask for an official statement and whether dues must be resolved before transfer. Do not pay an unofficial intermediary."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for local water utility and consumer services.",
    "Municipal water board / urban local body / development authority official portal — primary source for consumer account transfer, correction and fee instructions.",
    "CPGRAMS: https://pgportal.gov.in/ — central grievance route only when the responsible authority and matter fall within its scope."
  ],
  "workflow": {
    "heading": "Prepare a utility connection or account update",
    "description": "This guide does not access utility accounts, submit applications, calculate a final bill or connect/disconnect service. Use the utility's official secure channel. Do not enter consumer numbers, full addresses, bank details, OTPs or passwords.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "city",
        "label": "City / local body",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "utility",
        "label": "Water utility / board",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "requestType",
        "label": "Request type",
        "type": "select",
        "required": true,
        "options": [
          "Ownership transfer",
          "Consumer name correction",
          "Contact detail update",
          "Occupancy change",
          "Other"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "connectionType",
        "label": "Connection type",
        "type": "select",
        "required": true,
        "options": [
          "Domestic",
          "Commercial",
          "Institutional",
          "Other / confirm"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "evidence",
        "label": "Evidence type to confirm with utility",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "requestDate",
        "label": "Application date",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "Utility-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not started",
          "Submitted",
          "Acknowledged",
          "Documents requested",
          "Dues review",
          "Under review",
          "Updated",
          "Returned / rejected"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      }
    ],
    "nextSteps": [
      "Confirm the service owner and exact request type for the premises.",
      "Check the current licensee/utility notice and record the source URL and date checked.",
      "Submit only through the official utility portal or office and pay only through verified channels.",
      "Retain acknowledgement privately and verify the updated account or connection with the utility."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary distribution licensee, municipal water board and State/UT regulator sources. Record exact local jurisdiction, URL, publication/effective date and last-verified date; do not invent fees, timelines or service availability.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect consumer account numbers, full premises addresses, identity documents, bank credentials or OTPs."
  }
};
