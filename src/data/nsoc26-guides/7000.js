export default {
  "id": "7000",
  "title": "[NSOC26][level2][feature] School Transfer Certificate Request and Follow-Up Guide",
  "summary": "Prepare a school transfer-certificate request, identify the school or board responsible for issuing it, and organise a respectful follow-up if records or dues need clarification.",
  "focus": "Issuing authority, required documents, fees (if any), timelines and appeal routes depend on the school type, board, State/UT and local rules. The guide never promises an issuance date or submits a request.",
  "jurisdictionNote": "Government, aided, private, residential and board-affiliated schools may follow different processes. Confirm the responsible school office, education department or board before relying on any checklist or fee.",
  "steps": [
    {
      "title": "Identify the responsible authority",
      "detail": "Identify the current school, school management type, board affiliation and the authority that maintains the student's admission and attendance record."
    },
    {
      "title": "Obtain the current official instructions",
      "detail": "Ask the school office for its current transfer-certificate request procedure, application format, required supporting documents and any outstanding-record clarification process."
    },
    {
      "title": "Prepare the required information",
      "detail": "Prepare only the documents the school or competent authority officially requests. Keep originals secure and share copies only through the school's verified channel."
    },
    {
      "title": "Submit only through the official channel",
      "detail": "Submit the request through the school's stated office or portal and obtain a dated acknowledgement. This guide does not send a request to the school."
    },
    {
      "title": "Check progress and resolve gaps",
      "detail": "If the request is pending, ask the school office for the current status, any missing item and an expected response date supported by its published process."
    },
    {
      "title": "Retain evidence and follow up",
      "detail": "If there is an unresolved refusal or delay, request the reason in writing and identify the appropriate management, education department or board grievance channel for that school type."
    }
  ],
  "checklist": [
    {
      "id": "item-1",
      "label": "School name, management type and board identified",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-2",
      "label": "Current TC application procedure obtained from school",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-3",
      "label": "Required documents confirmed by issuing authority",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-4",
      "label": "Outstanding record/dues clarification requested where relevant",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-5",
      "label": "Request submitted through official school channel",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-6",
      "label": "Dated acknowledgement retained privately",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-7",
      "label": "Written status or reason for delay requested",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-8",
      "label": "Correct management/department/board escalation route identified",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    }
  ],
  "scenarios": [
    {
      "title": "School asks for an additional document",
      "response": "Ask which rule or current school instruction requires it and whether an alternative is accepted. Do not send originals or unnecessary sensitive records through informal messaging."
    },
    {
      "title": "Transfer certificate is delayed",
      "response": "Request a dated status and identify the specific pending action. Escalate only through the authority responsible for that school type."
    },
    {
      "title": "Student is moving across State/board",
      "response": "Ask the receiving school and current school which transfer and migration records are required. A transfer certificate and board migration certificate may be different documents."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT education services; verify the local competent authority.",
    "Ministry of Education: https://www.education.gov.in/ — official central education information; school-level rules may be State/UT or board-specific.",
    "For CBSE-affiliated schools, confirm current circulars and school processes at https://www.cbse.gov.in/; do not assume CBSE rules apply to other boards."
  ],
  "workflow": {
    "heading": "Prepare a renewal / follow-up record",
    "description": "This is a session-only preparation aid. It does not submit an application, retrieve a live status, change school records or contact an authority. Do not enter passwords, OTPs, Aadhaar numbers, bank credentials or full personal identifiers.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "schoolType",
        "label": "School management type",
        "type": "select",
        "required": true,
        "options": [
          "Government",
          "Government-aided",
          "Private unaided",
          "Residential / special school",
          "Other / confirm"
        ],
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "board",
        "label": "Board / curriculum authority",
        "type": "text",
        "required": false,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "currentSchool",
        "label": "Current school name",
        "type": "text",
        "required": true,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "requestDate",
        "label": "Request submission date",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "School-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not submitted",
          "Submitted",
          "Acknowledged",
          "Documents requested",
          "Under review",
          "Issued",
          "Refused / clarification needed",
          "Unknown"
        ],
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "followup",
        "label": "Next follow-up date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Verify the current official instructions for the exact scheme, school or authority.",
      "Record the exact status wording and the date it was viewed; do not infer a decision from an incomplete status.",
      "Ask the responsible office to identify missing information and the official correction route.",
      "Keep acknowledgements and reference numbers privately and use only published secure follow-up channels."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary government, board, school or scheme authority sources. Record the exact URL, jurisdiction, publication/effective date and last-verified date before presenting any deadline or rule as current.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect credentials, OTPs, Aadhaar, bank details or unnecessary student records."
  }
};
