export default {
  "id": "municipal-cremation-facility-grievance-acknowledgement-guide",
  "title": "Municipal Public Cremation Facility Grievance Acknowledgement Guide",
  "summary": "Explain how to locate official complaint acknowledgement channels and organise follow-up details for a public cremation facility grievance without accessing internal systems.",
  "focus": "Explain how to locate official complaint acknowledgement channels and organise follow-up details for a public cremation facility grievance without accessing internal systems.",
  "jurisdictionNote": "Public facility grievance procedures and mobile-library routes vary by district and managing authority. This guide does not access internal complaint systems, track live vehicles or guarantee service delivery.",
  "steps": [
    {
      "title": "Select the district and locality",
      "detail": "Choose the State, district, block, village or municipal area relevant to the request."
    },
    {
      "title": "Identify the responsible public office",
      "detail": "Confirm the office responsible for the facility, library route or grievance channel."
    },
    {
      "title": "Locate the official route or grievance procedure",
      "detail": "Use an authority-controlled page, public notice, route calendar or grievance instruction."
    },
    {
      "title": "Capture source publication details",
      "detail": "Record the issuing office, notice title, publication date and effective period."
    },
    {
      "title": "Confirm the service or facility scope",
      "detail": "Check that the procedure or route covers the selected facility or village."
    },
    {
      "title": "Check revisions and current instructions",
      "detail": "Look for revised, cancelled, postponed or replacement notices."
    },
    {
      "title": "Prepare an interactive enquiry brief",
      "detail": "Use the enquiry builder to organise the location, source and unresolved question."
    },
    {
      "title": "Use the official public channel",
      "detail": "Follow only the public channel published by the responsible authority."
    },
    {
      "title": "Keep personal information out of the enquiry",
      "detail": "Do not enter sensitive personal details, case narratives or credentials."
    },
    {
      "title": "Recheck before relying on a date or procedure",
      "detail": "Reconfirm time-sensitive routes, contact details and acknowledgement steps."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No facility-specific procedure or route is published",
      "response": "Mark the route as unknown and ask the district or department office for the current official procedure."
    },
    {
      "title": "An old calendar remains online",
      "response": "Mark the calendar historical unless a current source confirms it remains valid."
    },
    {
      "title": "Two official pages show different information",
      "response": "Keep both references and request clarification from the issuing authority."
    },
    {
      "title": "The managing authority is unclear",
      "response": "Use the district directory to identify the competent public office."
    },
    {
      "title": "A private listing claims a confirmed schedule or response time",
      "response": "Treat the claim as unverified until confirmed by the authority."
    },
    {
      "title": "A grievance has already been submitted",
      "response": "Use the authority's acknowledgement and follow-up channel; this guide cannot access internal systems."
    },
    {
      "title": "A public contact is outdated",
      "response": "Check the official department directory for an alternate public contact and report the stale entry."
    },
    {
      "title": "The issue requires urgent local assistance",
      "response": "Use the locally designated urgent assistance route rather than waiting for this directory."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and district websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and departments.",
    "District administration website: verify the managing office and public directory.",
    "Municipal authority website: locate public facility grievance procedures and official contact details.",
    "District library or State library department: verify mobile library routes and published calendars.",
    "Use only the authority's published acknowledgement and follow-up guidance.",
    "Use CPGRAMS only where the matter is within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not treat private posts or old calendars as proof of current route or complaint status."
  ],
  "workflow": {
    "heading": "Prepare a service follow-up enquiry",
    "description": "This interactive builder is session-only. It organises a general question about a public grievance route or library schedule; it does not submit a complaint or show internal status.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "Enter State and district"
      },
      {
        "name": "locality",
        "label": "Facility or municipal area",
        "type": "text",
        "required": true,
        "placeholder": "Enter village, block or municipal area"
      },
      {
        "name": "service",
        "label": "Grievance subject",
        "type": "text",
        "required": false,
        "placeholder": "Use public facility or service name"
      },
      {
        "name": "record",
        "label": "Original public channel",
        "type": "text",
        "required": false,
        "placeholder": "Notice, route or procedure title"
      },
      {
        "name": "status",
        "label": "Acknowledgement status",
        "type": "select",
        "required": true,
        "options": [
          "Official acknowledgement route located",
          "Only general grievance portal found",
          "Facility-specific route unclear",
          "No official route found",
          "Conflicting instructions"
        ]
      },
      {
        "name": "date",
        "label": "Complaint date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official authority URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority website"
      },
      {
        "name": "topic",
        "label": "Follow-up topic",
        "type": "select",
        "required": true,
        "options": [
          "Find acknowledgement channel",
          "Clarify reference number process",
          "Ask how to follow up",
          "Find facility managing office",
          "Report outdated public instructions"
        ]
      },
      {
        "name": "question",
        "label": "Question for grievance office",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the public information that needs clarification"
      },
      {
        "name": "lastChecked",
        "label": "Last checked date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm the managing authority through an official district or department directory.",
      "Locate the current grievance instructions or mobile library calendar.",
      "Check publication dates and any later revisions.",
      "Use the authority's published public contact for clarification or follow-up.",
      "Retain the acknowledgement or route notice supplied by the authority.",
      "Recheck time-sensitive information before travelling or escalating."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Facility and managing authority",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Published grievance channel",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Acknowledgement information",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Reference and follow-up guidance",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Escalation route if published",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Public contact details",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Correction and revision notices",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Privacy and verification log",
      "requiredEvidence": [
        "Official service or facility name",
        "Managing authority",
        "Geographic scope",
        "Publication or effective date",
        "Official source URL",
        "Public contact route"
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
      "question": "Is the responsible authority confirmed?",
      "ifYes": "Use its official public instructions.",
      "ifNo": "Check the district and department directory.",
      "ifUnknown": "Mark the authority unconfirmed."
    },
    {
      "question": "Is the procedure or schedule current?",
      "ifYes": "Record its publication date.",
      "ifNo": "Find a current revision.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does it cover the selected locality?",
      "ifYes": "Use only the published scope.",
      "ifNo": "Do not extrapolate to other areas.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Is an acknowledgement available?",
      "ifYes": "Use it for follow-up with the authority.",
      "ifNo": "Ask the authority how acknowledgement is issued.",
      "ifUnknown": "Do not assume a reference exists."
    },
    {
      "question": "Is the matter urgent?",
      "ifYes": "Use the locally designated urgent channel.",
      "ifNo": "Use the standard public enquiry route.",
      "ifUnknown": "Seek local guidance."
    }
  ],
  "faq": [
    {
      "question": "Can this guide access internal grievance records?",
      "answer": "No. It only helps locate public instructions and prepare a follow-up question."
    },
    {
      "question": "Does an acknowledgement mean the issue is resolved?",
      "answer": "No. Acknowledgement and resolution are separate; follow the authority's published process."
    },
    {
      "question": "Does the route directory show live van location?",
      "answer": "No. Only officially published route calendars are shown; no live tracking is provided."
    },
    {
      "question": "What if the calendar is old?",
      "answer": "Mark it historical and ask the library office for the latest schedule."
    },
    {
      "question": "Can a private listing confirm a government route?",
      "answer": "No. Verify the route with the responsible public library authority."
    },
    {
      "question": "Does the enquiry builder submit a grievance?",
      "answer": "No. The builder runs locally and does not transmit a complaint or application."
    },
    {
      "question": "Should personal case details be entered?",
      "answer": "No. Do not enter names, sensitive case histories, identity numbers, passwords or OTPs."
    },
    {
      "question": "How can a correction be requested?",
      "answer": "Use the official public contact or grievance channel and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "The managing office is named by an official source.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Geographic scope",
      "test": "The route or procedure covers the selected locality.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revision",
      "test": "Later route or procedure updates are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Status",
      "test": "No internal grievance status or live vehicle location is implied.",
      "failureLabel": "Status not available"
    },
    {
      "rule": "Contact",
      "test": "Public contact matches an official authority page.",
      "failureLabel": "Contact needs review"
    },
    {
      "rule": "Privacy",
      "test": "No sensitive complaint or personal data is requested.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Correction",
      "test": "Outdated and conflicting information remains visible.",
      "failureLabel": "Clarification required"
    }
  ]
};
