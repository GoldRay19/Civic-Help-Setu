export default {
  "id": "6979",
  "title": "[NSOC26][level2][feature] Electricity New Connection Application Preparation Guide",
  "summary": "Help applicants prepare a new electricity-connection enquiry by identifying the distribution licensee, service category, load requirements and official application channel.",
  "focus": "Connection charges, service timelines, technical feasibility, sanctioned load, documents and inspections depend on the distribution licensee and applicable State/UT regulations. This guide does not create a connection request.",
  "jurisdictionNote": "Identify the DISCOM or distribution licensee serving the premises. Do not assume the same forms, charges or timelines apply across State/UTs, urban/rural areas or connection categories.",
  "steps": [
    {
      "title": "Identify the utility and service area",
      "detail": "Identify the premises' State/UT, district, locality and electricity distribution licensee from an official service-area directory or existing nearby utility communication."
    },
    {
      "title": "Select the correct request type",
      "detail": "Select the connection category (domestic, commercial, agricultural, industrial or other) and estimate the requested load only after reviewing the licensee's current guidance."
    },
    {
      "title": "Read the official application process",
      "detail": "Open the distribution licensee's official new-connection portal and read the current document list, application steps, service standards and payment instructions."
    },
    {
      "title": "Confirm technical and document requirements",
      "detail": "Check whether ownership/occupancy proof, wiring/installation certificate, load details, site plan or other evidence is required for the selected category. Confirm accepted alternatives with the licensee."
    },
    {
      "title": "Submit and pay only through official channels",
      "detail": "Submit the application only through the licensee's official portal or office and pay only through its verified payment channel. Retain the acknowledgement and official receipt privately."
    },
    {
      "title": "Track and verify the result",
      "detail": "Track the application through the licensee's official reference system. Respond to inspection, technical feasibility or document requests through the published process and verify the connection/meter details before use."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "State/UT and distribution licensee identified",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-2",
      "label": "Premises service area and connection category confirmed",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-3",
      "label": "Requested load and applicable category checked",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-4",
      "label": "Current official application and document checklist reviewed",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-5",
      "label": "Technical inspection/installation requirements confirmed",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-6",
      "label": "Official application channel and payment method verified",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement and official receipt retained privately",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    },
    {
      "id": "check-8",
      "label": "Application status and meter/connection details verified",
      "detail": "Confirm with the responsible utility; keep consumer numbers, full addresses and documents private."
    }
  ],
  "scenarios": [
    {
      "title": "Distribution licensee is unclear",
      "response": "Use the State electricity regulator or utility's official service-area information to identify the responsible licensee before applying."
    },
    {
      "title": "Premises needs a higher load or special category",
      "response": "Ask the licensee whether a separate technical application, estimate or inspection is required. Do not assume a standard domestic connection flow applies."
    },
    {
      "title": "Applicant receives a payment link by message",
      "response": "Do not pay through an unsolicited link. Navigate independently to the licensee's official website and confirm the application/payment reference."
    }
  ],
  "sourceHints": [
    "Ministry of Power: https://powermin.gov.in/ — official central electricity-sector information and links to relevant institutions.",
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT electricity connection services.",
    "State Electricity Regulatory Commission and distribution licensee official portal — primary source for connection category, charges, service standards and application steps."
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
        "name": "district",
        "label": "District / locality",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "licensee",
        "label": "Distribution licensee / DISCOM",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "category",
        "label": "Connection category",
        "type": "select",
        "required": true,
        "options": [
          "Domestic",
          "Commercial",
          "Agricultural",
          "Industrial",
          "Institutional",
          "Other / confirm"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "load",
        "label": "Requested load (as per utility guidance)",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "premises",
        "label": "Premises type",
        "type": "select",
        "required": true,
        "options": [
          "Owned",
          "Rented / occupied",
          "Under construction",
          "Other"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "applicationDate",
        "label": "Application date",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "Licensee-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not started",
          "Submitted",
          "Acknowledged",
          "Document review",
          "Technical feasibility",
          "Inspection pending",
          "Estimate/payment pending",
          "Connected",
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
