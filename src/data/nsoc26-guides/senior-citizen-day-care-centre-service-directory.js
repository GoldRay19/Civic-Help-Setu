export default {
  "id": "senior-citizen-day-care-centre-service-directory",
  "title": "Government Senior Citizen Day-Care Centre Service Directory",
  "summary": "Discover publicly supported senior citizen day-care centres, their published service scope, access details and official enquiry channels without collecting health or attendance information.",
  "focus": "Discover publicly supported senior citizen day-care centres, their published service scope, access details and official enquiry channels without collecting health or attendance information.",
  "jurisdictionNote": "Public service scope, eligibility, operating arrangements and competent offices vary by State/UT and district. This directory is informational and does not guarantee a place, event outcome, eligibility or service availability.",
  "steps": [
    {
      "title": "Select jurisdiction",
      "detail": "Choose the relevant State, district, block or local authority."
    },
    {
      "title": "Identify the responsible authority",
      "detail": "Identify the public body responsible for the event, centre or service."
    },
    {
      "title": "Locate the official record",
      "detail": "Locate the primary notice or centre profile on an official website."
    },
    {
      "title": "Capture publication details",
      "detail": "Capture the notice title, issuing office, publication date and effective period."
    },
    {
      "title": "Confirm geographic scope",
      "detail": "Check that the stated location and service scope match the user's area or question."
    },
    {
      "title": "Review published conditions",
      "detail": "Review published eligibility, access conditions and any exclusions without filling gaps by assumption."
    },
    {
      "title": "Check revisions and closures",
      "detail": "Look for revisions, postponements, closures or replacement notices."
    },
    {
      "title": "Prepare a focused enquiry",
      "detail": "Use the interactive enquiry builder to organise unresolved details and the source trail."
    },
    {
      "title": "Use the official contact route",
      "detail": "Contact the named public office using its published contact route."
    },
    {
      "title": "Reconfirm before acting",
      "detail": "Recheck time-sensitive information before travelling, attending or taking action."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official notice or centre profile is found",
      "response": "Mark the record as not located and ask the relevant district office where current information is published."
    },
    {
      "title": "Two official pages show different dates, hours or service descriptions",
      "response": "Keep both references visible and request clarification from the issuing authority."
    },
    {
      "title": "The published notice is past its effective period",
      "response": "Mark it as historical or expired unless a current notice confirms otherwise."
    },
    {
      "title": "The managing authority is not clearly identified",
      "response": "Use the official district or department directory before directing an enquiry."
    },
    {
      "title": "A private listing contains additional unverified details",
      "response": "Treat the extra information as unverified until an authority-controlled source confirms it."
    },
    {
      "title": "The public contact channel is no longer working",
      "response": "Check the department's official contact page for an alternate channel and report the stale listing."
    },
    {
      "title": "A service or facility detail is not published",
      "response": "Mark the detail unknown; absence of information is not proof that the service is unavailable."
    },
    {
      "title": "An urgent personal or health matter is raised",
      "response": "This directory is not an emergency or clinical service; use the appropriate local emergency or professional channel."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and department websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and responsible departments.",
    "District administration website: verify official notices, venue details, service directories and contact pages.",
    "Relevant State department or public institution: check the primary notice and later amendments.",
    "District-level managing office: confirm local scope, current contact details and the official next step.",
    "For legal services events, check the official legal services authority or court website named by the notice.",
    "For social welfare centres, check the State social welfare department and district welfare office.",
    "Use CPGRAMS only where the matter falls within Central Government grievance jurisdiction: https://pgportal.gov.in/."
  ],
  "workflow": {
    "heading": "Build an interactive service enquiry",
    "description": "Use this session-only builder to organise the location, official record and unresolved question. It does not submit an application, reserve a place or confirm service availability.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "Enter State, district or local area"
      },
      {
        "name": "locality",
        "label": "Town, block or locality",
        "type": "text",
        "required": true,
        "placeholder": "Enter town, block or locality"
      },
      {
        "name": "recordName",
        "label": "Centre name",
        "type": "text",
        "required": false,
        "placeholder": "Name shown in the official source"
      },
      {
        "name": "authority",
        "label": "Managing authority",
        "type": "text",
        "required": false,
        "placeholder": "Confirm the managing public office"
      },
      {
        "name": "recordStatus",
        "label": "Published service category",
        "type": "select",
        "required": true,
        "options": [
          "Official profile located",
          "Partial service information",
          "Outdated profile",
          "No centre profile found",
          "Conflicting details"
        ]
      },
      {
        "name": "publicationDate",
        "label": "Operating hours status",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official centre URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority domain"
      },
      {
        "name": "questionType",
        "label": "Accessibility details to confirm",
        "type": "select",
        "required": true,
        "options": [
          "Need service scope confirmation",
          "Need operating hours confirmation",
          "Need transport or access details",
          "Need eligibility clarification",
          "Need current contact information",
          "Report outdated public information"
        ]
      },
      {
        "name": "question",
        "label": "Enquiry question",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the missing or conflicting public information"
      },
      {
        "name": "lastVerified",
        "label": "Last verified date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm the responsible authority using an official directory.",
      "Open the latest primary notice or service profile.",
      "Check the notice date, effective period and any later revision.",
      "Ask the authority to clarify missing or conflicting details.",
      "Use only the published official channel for any application or participation request.",
      "Retain the acknowledgement and recheck time-sensitive information."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Centre identity and location",
      "requiredEvidence": [
        "Official name",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Managing authority",
      "requiredEvidence": [
        "Issuing or managing office",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Published service and activities",
      "requiredEvidence": [
        "Jurisdiction covered",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Operating hours and access",
      "requiredEvidence": [
        "Official profile URL",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Published eligibility or service area",
      "requiredEvidence": [
        "Official name",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Accessibility and transport details",
      "requiredEvidence": [
        "Issuing or managing office",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Official enquiry contacts",
      "requiredEvidence": [
        "Jurisdiction covered",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Verification and correction history",
      "requiredEvidence": [
        "Official profile URL",
        "Publication or effective date",
        "Public contact route",
        "Source owner",
        "Correction or revision history"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    }
  ],
  "decisionPaths": [
    {
      "question": "Is the public authority identified?",
      "ifYes": "Use that authority's official records.",
      "ifNo": "Check the district and department directories.",
      "ifUnknown": "Mark the managing office as unconfirmed."
    },
    {
      "question": "Is the primary source current?",
      "ifYes": "Record the date and effective period.",
      "ifNo": "Look for a revision, postponement or replacement.",
      "ifUnknown": "Ask the issuing office to confirm."
    },
    {
      "question": "Does the record cover the selected locality?",
      "ifYes": "Use only the stated geographic scope.",
      "ifNo": "Do not extrapolate to nearby areas.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Are service details explicitly published?",
      "ifYes": "Summarise only the published details.",
      "ifNo": "Mark them unknown.",
      "ifUnknown": "Do not assume availability."
    },
    {
      "question": "Is an official submission required?",
      "ifYes": "Direct the user to the published channel.",
      "ifNo": "Keep the interaction informational.",
      "ifUnknown": "Confirm the process with the authority."
    }
  ],
  "faq": [
    {
      "question": "Does this directory show live availability?",
      "answer": "No. It organises public information; current availability must be confirmed with the responsible authority."
    },
    {
      "question": "Can I rely on a notice without a date?",
      "answer": "No. Mark freshness as unknown and ask the issuing office whether the information remains current."
    },
    {
      "question": "What if two government pages disagree?",
      "answer": "Keep the conflict visible and request clarification from the authority that issued or maintains the record."
    },
    {
      "question": "Can private listings prove official service details?",
      "answer": "No. Use them only as discovery clues and verify details on an official authority source."
    },
    {
      "question": "Does this guide submit a request or application?",
      "answer": "No. The builder prepares an enquiry locally and does not transmit it."
    },
    {
      "question": "Should personal or health information be entered?",
      "answer": "No. Avoid identity numbers, passwords, OTPs, bank details, diagnoses or unnecessary personal records."
    },
    {
      "question": "How do I handle an outdated public contact?",
      "answer": "Use the authority's official directory to find an alternate public contact and report the stale entry."
    },
    {
      "question": "What does an unknown service detail mean?",
      "answer": "It means no reliable source has confirmed the detail; do not assume it is present or absent."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "An official source identifies the managing or issuing body.",
      "failureLabel": "Authority not confirmed"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are recorded where available.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Geographic scope",
      "test": "The source explicitly covers the selected district or locality.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revisions",
      "test": "Later correction, postponement or supersession notices are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Service claims",
      "test": "No availability, eligibility or outcome is inferred beyond the source.",
      "failureLabel": "Claim exceeds evidence"
    },
    {
      "rule": "Contacts",
      "test": "Public contact details match an authority-controlled page.",
      "failureLabel": "Contact requires recheck"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive enquiry details are used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Corrections",
      "test": "Conflicts and missing information remain visible.",
      "failureLabel": "Clarification required"
    }
  ]
};
