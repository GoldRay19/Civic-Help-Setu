export default {
  "id": "municipal-public-drinking-water-point-repair-reporting-guide",
  "title": "Municipal Public Drinking Water Point Repair Reporting Guide",
  "summary": "Identify the likely public maintenance authority and prepare a factual repair enquiry for broken or dry public drinking-water points without claiming live water quality or availability.",
  "focus": "Identify the likely public maintenance authority and prepare a factual repair enquiry for broken or dry public drinking-water points without claiming live water quality or availability.",
  "jurisdictionNote": "Public asset ownership, archive rules, fee schedules and maintenance responsibilities vary by State/UT and local authority. This guide does not estimate charges, verify live water quality or submit a complaint.",
  "steps": [
    {
      "title": "Choose the local jurisdiction",
      "detail": "Select State, district, municipality, ward or the relevant public institution."
    },
    {
      "title": "Identify the public asset or record owner",
      "detail": "Confirm the managing office from an authority-controlled directory or order."
    },
    {
      "title": "Locate the official notice or maintenance directory",
      "detail": "Use the official archive, municipal, utility or department website."
    },
    {
      "title": "Capture source and publication details",
      "detail": "Record the issuing authority, notice title, publication date and effective date."
    },
    {
      "title": "Confirm the relevant scope and category",
      "detail": "Check that the record or asset is within the stated geographic and service scope."
    },
    {
      "title": "Check currentness and later amendments",
      "detail": "Look for later fee orders, correction notices, asset transfers or updated procedures."
    },
    {
      "title": "Prepare the enquiry interactively",
      "detail": "Use the enquiry builder to organise only the details needed for a public enquiry."
    },
    {
      "title": "Use the official public channel",
      "detail": "Follow the authority's published complaint, application or information route."
    },
    {
      "title": "Retain a non-sensitive reference",
      "detail": "Keep the acknowledgement supplied by the authority; do not enter credentials here."
    },
    {
      "title": "Reconfirm before relying on the information",
      "detail": "Recheck charges, contact details and time-sensitive procedures before acting."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official fee or repair procedure is found",
      "response": "Mark the information as not located and ask the managing office where its current public procedure is published."
    },
    {
      "title": "Two official sources show different amounts or asset owners",
      "response": "Preserve both source references and ask the responsible authority to confirm the current record."
    },
    {
      "title": "A fee order is older than the current financial period",
      "response": "Do not reuse an old amount or assume it remains effective; request the current order."
    },
    {
      "title": "The public contact route is not working",
      "response": "Check the official department directory for an alternate public contact and report the stale entry."
    },
    {
      "title": "A third-party site provides an estimated amount or repair promise",
      "response": "Do not treat estimates or promises as official; verify charges and repair channels with the authority."
    },
    {
      "title": "The asset or record belongs to another agency",
      "response": "Ask for the correct agency and use its official channel rather than submitting to an assumed owner."
    },
    {
      "title": "The issue appears urgent or unsafe",
      "response": "Keep a safe distance from hazards and use the locally designated urgent public-safety route."
    },
    {
      "title": "The source does not describe the requested format or service",
      "response": "Mark the detail unknown and ask the issuing office for a written clarification."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and district authority websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and departments.",
    "District administration website: verify the relevant office and official public directory.",
    "Municipal corporation or municipality: check asset maintenance, water point and grievance notices.",
    "Water supply board or public utility: verify ownership where the asset is managed outside the municipality.",
    "District archive or State archives department: locate current reproduction fee orders and application rules.",
    "Use CPGRAMS only for matters within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Never treat an estimated fee, water status or repair promise from an unofficial source as confirmed."
  ],
  "workflow": {
    "heading": "Build an interactive authority enquiry",
    "description": "This local session-only builder organises the asset or archive record, source trail and unresolved question. It does not submit a complaint, request, payment or application.",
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
        "label": "Ward or locality",
        "type": "text",
        "required": true,
        "placeholder": "Enter ward or broad locality"
      },
      {
        "name": "asset",
        "label": "Public water point location",
        "type": "text",
        "required": false,
        "placeholder": "Use public facility or collection name"
      },
      {
        "name": "category",
        "label": "Visible issue type",
        "type": "text",
        "required": false,
        "placeholder": "Describe the record type or visible issue"
      },
      {
        "name": "authorityStatus",
        "label": "Responsible authority status",
        "type": "select",
        "required": true,
        "options": [
          "Municipal authority identified",
          "Water board or utility identified",
          "Road or institution owner may apply",
          "Authority unclear",
          "Contact details outdated"
        ]
      },
      {
        "name": "observationDate",
        "label": "Observation date",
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
        "name": "issueType",
        "label": "Urgency or safety issue",
        "type": "select",
        "required": true,
        "options": [
          "Find maintenance authority",
          "Report broken fixture",
          "Report dry or inaccessible point",
          "Clarify water point ownership",
          "Find official urgent safety route"
        ]
      },
      {
        "name": "question",
        "label": "Question for maintenance office",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the missing or conflicting public information"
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
      "Confirm the managing authority from an official directory or order.",
      "Locate the latest fee notice, asset record or maintenance procedure.",
      "Check its effective date and any later correction or transfer notice.",
      "Ask the responsible office to clarify missing or conflicting information.",
      "Use only the official application or repair reporting channel.",
      "Retain the acknowledgement and recheck time-sensitive details."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Public water point identity",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Asset owner and maintenance office",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Location and public landmark",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Issue categories and safe observation",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Official repair reporting route",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Urgent safety guidance",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Acknowledgement and follow-up",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Source freshness and correction log",
      "requiredEvidence": [
        "Official record or asset identifier",
        "Managing authority",
        "Geographic scope",
        "Source URL",
        "Publication or verification date",
        "Public enquiry route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    }
  ],
  "decisionPaths": [
    {
      "question": "Is the managing authority confirmed?",
      "ifYes": "Use its official directory and procedure.",
      "ifNo": "Check the district or department asset directory.",
      "ifUnknown": "Keep ownership marked unknown."
    },
    {
      "question": "Is the fee or repair process current?",
      "ifYes": "Record the publication and effective dates.",
      "ifNo": "Find a later order or updated process.",
      "ifUnknown": "Ask the managing office."
    },
    {
      "question": "Does the source cover this asset or record type?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer rules from another asset.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Are charges explicitly published?",
      "ifYes": "Record only the stated amounts and components.",
      "ifNo": "Do not estimate a fee.",
      "ifUnknown": "Mark the charge as unknown."
    },
    {
      "question": "Is the situation urgent?",
      "ifYes": "Use the local urgent safety channel.",
      "ifNo": "Use the standard official enquiry route.",
      "ifUnknown": "Seek local safety guidance before approaching."
    }
  ],
  "faq": [
    {
      "question": "Are fees or water availability shown live?",
      "answer": "No. It is a source discovery and enquiry preparation tool, not a live service feed."
    },
    {
      "question": "Can an amount be estimated from another district?",
      "answer": "No. Charges and procedures must come from the relevant authority and current order."
    },
    {
      "question": "What if the responsible authority is uncertain?",
      "answer": "Mark ownership as unconfirmed and ask the district or department directory for the responsible office."
    },
    {
      "question": "Does a private listing prove a public service rule?",
      "answer": "No. Private listings are discovery clues only and must be checked against official sources."
    },
    {
      "question": "How are outdated notices handled?",
      "answer": "Mark them outdated or superseded and seek a current notice from the issuing office."
    },
    {
      "question": "Does this guide submit a complaint or application?",
      "answer": "No. The enquiry builder runs locally and does not transmit a complaint or application."
    },
    {
      "question": "Should personal or payment details be entered?",
      "answer": "No. Do not enter passwords, OTPs, bank details, identity numbers or sensitive information."
    },
    {
      "question": "What if the issue is an immediate safety hazard?",
      "answer": "Use the locally designated urgent safety or emergency route; do not wait for this directory."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "The asset or record owner is named by an official source.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The record applies to the selected locality and asset category.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Charges",
      "test": "No fee is estimated or transferred from another district.",
      "failureLabel": "Charge unsupported"
    },
    {
      "rule": "Live status",
      "test": "No live water availability or repair status is implied.",
      "failureLabel": "Live status not verified"
    },
    {
      "rule": "Contact",
      "test": "Public contacts match an authority-controlled page.",
      "failureLabel": "Contact needs review"
    },
    {
      "rule": "Privacy",
      "test": "Only minimal non-sensitive enquiry details are used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Correction",
      "test": "Conflicts and outdated records are visibly flagged.",
      "failureLabel": "Clarification required"
    }
  ]
};
