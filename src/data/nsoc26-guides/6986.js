export default {
  "id": "6986",
  "title": "[NSOC26][level2][feature] Passport Police Verification Status Guidance",
  "summary": "Help passport applicants understand the police-verification stage, identify the official Passport Seva status and prepare a safe enquiry when verification is pending or an objection is raised.",
  "focus": "Police verification may differ by application category, address history, local police process and passport authority decision. This guide does not access Passport Seva records or predict dispatch.",
  "jurisdictionNote": "Use the current Passport Seva instructions and the passport office/police authority responsible for the application. Status wording and next steps may differ by case; do not assume a fixed timeline.",
  "steps": [
    {
      "title": "Open the official record securely",
      "detail": "Open the official Passport Seva portal and identify the current application category and status using the portal's secure login. Do not enter file numbers, passwords or OTPs in this guide."
    },
    {
      "title": "Read the exact status or allegation",
      "detail": "Read the exact status wording and date displayed. Distinguish police verification initiated, report pending, report submitted, adverse/clarification requested and passport authority review."
    },
    {
      "title": "Identify the competent authority and route",
      "detail": "Confirm the police station or verification unit responsible for the address supplied in the application using the official communication or passport authority instructions."
    },
    {
      "title": "Preserve the relevant evidence",
      "detail": "If a visit or document request is issued, follow the official notice and ask the responsible police unit which records are required. Keep originals secure and never pay an unofficial agent."
    },
    {
      "title": "Prepare a factual enquiry",
      "detail": "If the status remains pending or a visit could not be completed, contact the Passport Seva helpdesk or passport office through its published channel and request the correct follow-up route."
    },
    {
      "title": "Retain acknowledgement and follow up",
      "detail": "If an adverse report or objection appears, read the official communication and respond through the passport authority's prescribed process. Do not assume that contacting a local station alone changes the passport application decision."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Official Passport Seva portal accessed securely",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-2",
      "label": "Exact application status and date noted privately",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-3",
      "label": "Responsible police station/unit identified from official communication",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-4",
      "label": "Any official visit or document request reviewed",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-5",
      "label": "Required documents confirmed directly with authority",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-6",
      "label": "Passport Seva enquiry/reference retained privately",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-7",
      "label": "Adverse report or objection response route checked",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-8",
      "label": "No file number, OTP or personal address posted publicly",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    }
  ],
  "scenarios": [
    {
      "title": "Police verification is pending",
      "response": "Check the portal's current status and any communication. Ask the responsible unit or Passport Seva helpdesk whether an action is pending; do not assume the cause or timeline."
    },
    {
      "title": "Applicant has moved after applying",
      "response": "Follow Passport Seva's current address-change or clarification instructions. Do not attempt to redirect verification informally."
    },
    {
      "title": "Status shows an adverse report",
      "response": "Read the official notice and ask the passport authority for the prescribed clarification/re-verification process. The guide cannot overturn or interpret the report."
    }
  ],
  "sourceHints": [
    "Passport Seva: https://www.passportindia.gov.in/ — primary source for application status, police-verification instructions and official helpdesk routes.",
    "Ministry of External Affairs: https://www.mea.gov.in/ — official passport policy and consular information.",
    "Use the police unit/contact only when identified through an official Passport Seva communication or government directory."
  ],
  "workflow": {
    "heading": "Prepare a status enquiry or dispute",
    "description": "This guide does not query Passport Seva or eChallan records, file a dispute, cancel a challan or alter a police report. Use official secure services directly. Do not enter passport file numbers, vehicle numbers, challan numbers, OTPs, passwords or personal addresses here.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "passportOffice",
        "label": "Passport office / jurisdiction",
        "type": "text",
        "required": true,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "applicationType",
        "label": "Application type",
        "type": "select",
        "required": true,
        "options": [
          "Fresh passport",
          "Re-issue",
          "Tatkaal / other category",
          "Not sure"
        ],
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "status",
        "label": "Exact portal status (do not enter file number)",
        "type": "select",
        "required": true,
        "options": [
          "Police verification initiated",
          "Pending with police",
          "Report submitted",
          "Adverse / clarification requested",
          "Under passport office review",
          "Dispatched",
          "Unknown"
        ],
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "statusDate",
        "label": "Date status was checked",
        "type": "date",
        "required": true
      },
      {
        "name": "policeUnit",
        "label": "Police station / unit shown in official notice",
        "type": "text",
        "required": false,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "followup",
        "label": "Next follow-up date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Verify the exact status on the official portal and record the date checked.",
      "Identify the issuing authority and any court referral before selecting a follow-up route.",
      "Preserve original evidence and submit only through the channel prescribed by the authority.",
      "Keep acknowledgements and identifiers private; follow the published review or court process."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use Passport Seva/MEA or Parivahan/issuing traffic authority/court sources. Record jurisdiction, exact URL, publication/effective date and last-verified date; do not claim live status access.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect passport file numbers, vehicle/challan identifiers, personal addresses, OTPs, passwords or evidence files."
  }
};
