export default {
  "id": "7002",
  "title": "[NSOC26][level2][feature] National Apprenticeship Portal Registration Walkthrough",
  "summary": "Prepare a National Apprenticeship Portal registration and application journey, with separate checks for profile readiness, establishment opportunities, contract progress and official follow-up.",
  "focus": "Registration is not the same as selection or contract approval. Vacancy details, eligibility, stipend, duration and establishment decisions must be checked in the current official opportunity and contract.",
  "jurisdictionNote": "Apprenticeship opportunities depend on the establishment, trade, qualification, age and other current notification criteria. Rules and portal workflows can change; follow the live official portal and applicable Apprentices Act/rules rather than this guide alone.",
  "steps": [
    {
      "title": "Identify the correct service",
      "detail": "Open the official apprenticeship portal and review the current candidate registration instructions, privacy notice and supported applicant categories."
    },
    {
      "title": "Open the official source",
      "detail": "Prepare the email/mobile access and qualification details requested by the portal. Do not share passwords, OTPs, Aadhaar numbers or bank credentials with an agent or in this guide."
    },
    {
      "title": "Check the relevant record",
      "detail": "Create or review the candidate profile using the portal's own fields. Ensure qualification, trade preferences and contact details are accurate before submitting changes."
    },
    {
      "title": "Confirm requirements",
      "detail": "Search opportunities using trade, location, establishment and qualification filters. Open the current opportunity notice and check eligibility, application window and selection method."
    },
    {
      "title": "Complete preparation",
      "detail": "Apply only through the official portal flow for the chosen opportunity. Save the acknowledgement privately and monitor portal notifications for employer action or document requests."
    },
    {
      "title": "Retain evidence and follow up",
      "detail": "Before accepting an offer, review the apprenticeship contract, trade, training period, stipend terms, workplace and grievance contact. Confirm that contract registration/approval is reflected by the competent portal authority."
    }
  ],
  "checklist": [
    {
      "id": "item-1",
      "label": "Official portal and current registration instructions reviewed",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-2",
      "label": "Candidate category and eligibility conditions checked",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-3",
      "label": "Profile information reviewed privately for accuracy",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-4",
      "label": "Trade and location preferences selected",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-5",
      "label": "Opportunity notice and closing date verified",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-6",
      "label": "Establishment identity and selection method checked",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-7",
      "label": "Application acknowledgement retained privately",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-8",
      "label": "Contract terms and portal status reviewed before acceptance",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    }
  ],
  "scenarios": [
    {
      "title": "Profile verification is pending",
      "response": "Check the portal's current status message and required correction path. Contact the published portal helpdesk if the expected verification step is unclear."
    },
    {
      "title": "Opportunity has expired or disappeared",
      "response": "Do not rely on a cached listing or third-party post. Reopen the official portal and confirm whether the establishment has published a new opportunity."
    },
    {
      "title": "Offer terms differ from the listing",
      "response": "Pause before accepting. Ask the establishment and portal helpdesk to clarify the written contract, trade, duration and stipend terms through official channels."
    }
  ],
  "sourceHints": [
    "National Apprenticeship Promotion Scheme portal: https://www.apprenticeshipindia.gov.in/ — use the live candidate and establishment workflows and current opportunity notices.",
    "Ministry of Skill Development and Entrepreneurship: https://www.msde.gov.in/ — official policy and scheme notices; confirm the applicable programme version.",
    "National Council for Vocational Education and Training: https://ncvet.gov.in/ — context for recognised awarding and assessment bodies where relevant."
  ],
  "workflow": {
    "heading": "Build a private preparation plan",
    "description": "This session organises public-service preparation details only. It does not register, submit, verify eligibility, reserve a place or change any government record. Do not enter passwords, OTPs, Aadhaar numbers, bank details or sensitive personal information.",
    "fields": [
      {
        "name": "category",
        "label": "Candidate category",
        "type": "select",
        "required": true,
        "options": [
          "Select category",
          "Student / fresher",
          "Graduate / diploma holder",
          "ITI / vocational qualification",
          "Other / confirm on portal"
        ]
      },
      {
        "name": "state",
        "label": "Preferred State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "trade",
        "label": "Trade / occupation",
        "type": "text",
        "required": true,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "qualification",
        "label": "Highest relevant qualification",
        "type": "text",
        "required": true,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "establishment",
        "label": "Establishment / opportunity",
        "type": "text",
        "required": false,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "applicationRef",
        "label": "Private application reference (do not paste credentials)",
        "type": "text",
        "required": false,
        "placeholder": "Enter only the minimum information needed"
      }
    ],
    "nextSteps": [
      "Confirm the State/UT and competent authority for the selected service.",
      "Open the current official notice or portal and compare its requirements with this guide.",
      "Record the official URL and date checked; treat unverified or unavailable information as unknown.",
      "Complete the checklist and keep any acknowledgement or personal reference in a private, secure location.",
      "Submit or follow up only through the official authority's own channel."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Only use primary government, regulator, awarding-body or institution sources. Record the exact source URL, jurisdiction, publication/effective date and last-verified date before marking any local record verified.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect or publish Aadhaar, OTPs, passwords, bank credentials, full identity numbers or unnecessary personal records."
  }
};
