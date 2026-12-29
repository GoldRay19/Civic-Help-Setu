export default {
  "id": "7003",
  "title": "[NSOC26][level2][feature] Skill Training Centre Enrolment and Course Verification",
  "summary": "Compare a candidate training centre and course against the responsible skill-development authority's current public records, then prepare an enrolment and verification enquiry.",
  "focus": "Centre recognition, course identity, training batch, awarding body, assessment and certificate verification are separate checks. A listing is not a guarantee of admission, placement or certification.",
  "jurisdictionNote": "Centre recognition, course affiliation, eligibility, fees and batch availability can vary by scheme, State/UT, district, training partner and awarding body. Verify each item independently before paying or sharing documents.",
  "steps": [
    {
      "title": "Identify the correct service",
      "detail": "Identify the training objective, preferred trade, qualification level and location; do not assume every centre offers every course or batch."
    },
    {
      "title": "Open the official source",
      "detail": "Search the official skill-development portal and the relevant State Skill Development Mission for a centre or training partner serving the selected district."
    },
    {
      "title": "Check the relevant record",
      "detail": "Match the centre's exact legal/display name, address, centre identifier and active status against the official record. Ask the authority how to report a mismatch."
    },
    {
      "title": "Confirm requirements",
      "detail": "Verify the exact course title, qualification pack or job role, awarding body, course code, duration and assessment arrangement from an official catalogue or authority notice."
    },
    {
      "title": "Complete preparation",
      "detail": "Ask the centre for the current batch schedule, eligibility, total charges, attendance rules, assessment process and written refund policy. Confirm any fee with the authority before payment."
    },
    {
      "title": "Retain evidence and follow up",
      "detail": "Retain the public listing URL, date checked, written responses and enrolment acknowledgement. Verify a certificate only through the issuing/awarding body's official verification channel."
    }
  ],
  "checklist": [
    {
      "id": "item-1",
      "label": "Trade, qualification level and district selected",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-2",
      "label": "Official centre listing located and date checked recorded",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-3",
      "label": "Centre identity and address matched with the authority record",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-4",
      "label": "Exact course title, code and awarding body verified",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-5",
      "label": "Eligibility and current batch availability confirmed directly",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-6",
      "label": "Fees, refund policy and assessment arrangements documented",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-7",
      "label": "Enrolment acknowledgement stored privately",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    },
    {
      "id": "item-8",
      "label": "Certificate verification route identified",
      "detail": "Confirm this from the current official source; keep personal identifiers and credentials private."
    }
  ],
  "scenarios": [
    {
      "title": "Centre is not listed or details differ",
      "response": "Do not treat the centre's own brochure as proof of recognition. Ask the State Skill Development Mission or relevant authority to confirm the centre identifier and current status before enrolment."
    },
    {
      "title": "Course is listed but batch availability is unclear",
      "response": "A catalogue entry does not establish an open batch. Request a dated confirmation from the centre and verify any scheme-specific batch on the responsible portal."
    },
    {
      "title": "Certificate cannot be verified",
      "response": "Contact the awarding body or competent authority using its published channel. Do not publish certificate numbers or upload identity documents to a public forum."
    }
  ],
  "sourceHints": [
    "Skill India Digital Hub: https://www.skillindiadigital.gov.in/ — discovery starting point for official skill programmes and training information; verify the exact centre/course record.",
    "Ministry of Skill Development and Entrepreneurship: https://www.msde.gov.in/ — locate current ministry notices and official State/UT skill mission references.",
    "National Council for Vocational Education and Training: https://ncvet.gov.in/ — confirm the relevant awarding/assessment ecosystem where applicable."
  ],
  "workflow": {
    "heading": "Build a private preparation plan",
    "description": "This session organises public-service preparation details only. It does not register, submit, verify eligibility, reserve a place or change any government record. Do not enter passwords, OTPs, Aadhaar numbers, bank details or sensitive personal information.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "select",
        "required": true,
        "options": [
          "Select State / UT",
          "Andhra Pradesh",
          "Delhi",
          "Gujarat",
          "Karnataka",
          "Maharashtra",
          "Tamil Nadu",
          "Uttar Pradesh",
          "Other / not listed"
        ]
      },
      {
        "name": "district",
        "label": "District or city",
        "type": "text",
        "required": true,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "trade",
        "label": "Trade / job role",
        "type": "text",
        "required": true,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "centre",
        "label": "Centre name or identifier",
        "type": "text",
        "required": false,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "course",
        "label": "Course title or code",
        "type": "text",
        "required": false,
        "placeholder": "Enter only the minimum information needed"
      },
      {
        "name": "awardingBody",
        "label": "Awarding / certifying body",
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
