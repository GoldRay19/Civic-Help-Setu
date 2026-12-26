export default {
  "id": "student-community-service-certificate-request-guide",
  "title": "Government Student Community Service Certificate Request Guide",
  "summary": "Help students prepare an institution-specific enquiry for proof of approved community service while distinguishing participation confirmation from academic credit.",
  "focus": "Help students prepare an institution-specific enquiry for proof of approved community service while distinguishing participation confirmation from academic credit.",
  "jurisdictionNote": "Facility and institution procedures, competent authorities and public records vary by district and State/UT. This guide does not make findings, certify participation or guarantee an official outcome.",
  "steps": [
    {
      "title": "Select the institution jurisdiction",
      "detail": "Choose the State, district and institution relevant to the question."
    },
    {
      "title": "Identify the competent public institution",
      "detail": "Confirm which public body manages the facility or programme."
    },
    {
      "title": "Locate the official notice or procedure",
      "detail": "Use the institution or department website rather than an unverified listing."
    },
    {
      "title": "Confirm the record's scope",
      "detail": "Check that the record applies to the named facility, programme or activity."
    },
    {
      "title": "Check dates and later amendments",
      "detail": "Capture publication, effective and expiry dates and search for later notices."
    },
    {
      "title": "Review published conditions",
      "detail": "Use only requirements explicitly stated by the issuing authority."
    },
    {
      "title": "Organise an enquiry with the interactive builder",
      "detail": "Enter only broad, non-sensitive details needed to prepare a question."
    },
    {
      "title": "Use the institution's official channel",
      "detail": "Follow the official application, enquiry or correction process if one is published."
    },
    {
      "title": "Keep unverified details clearly labelled",
      "detail": "Do not infer a finding, certificate, eligibility or outcome from an incomplete record."
    },
    {
      "title": "Recheck before relying on the information",
      "detail": "Reconfirm time-sensitive instructions with the responsible office."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official record is available",
      "response": "Mark the information as not located and ask the responsible office where its current public record is maintained."
    },
    {
      "title": "The record is old or superseded",
      "response": "Mark it historical until a current order or notice is confirmed."
    },
    {
      "title": "Two official pages show conflicting information",
      "response": "Preserve both source references and request clarification from the issuing authority."
    },
    {
      "title": "The managing authority is unclear",
      "response": "Use the district or department directory to identify the competent public body."
    },
    {
      "title": "A private source adds unsupported claims",
      "response": "Treat the extra claims as unverified unless an official source supports them."
    },
    {
      "title": "The public contact is outdated",
      "response": "Check the authority's official contact directory for an alternate public route."
    },
    {
      "title": "The user asks for a guarantee of outcome",
      "response": "Explain that only the competent authority can decide the matter or issue a document."
    },
    {
      "title": "The process differs between institutions",
      "response": "Do not generalise one institution's rules to another institution."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and department websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover official services and responsible departments.",
    "District administration website: verify local authority directories and notices.",
    "Relevant municipal or institution website: locate facility or programme policies, public records and contact routes.",
    "The office named on the original notice: confirm amendments and the current procedure.",
    "Official government orders and institutional circulars take precedence over unofficial summaries.",
    "Use CPGRAMS only where the matter is within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Record source dates and mark missing, conflicting or superseded information explicitly."
  ],
  "workflow": {
    "heading": "Prepare a focused official enquiry",
    "description": "This session-only interactive builder organises the institution, public record and unresolved question. It does not submit an application or guarantee an official decision.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "Enter State and district"
      },
      {
        "name": "institution",
        "label": "Institution name",
        "type": "text",
        "required": true,
        "placeholder": "Use the official institution name"
      },
      {
        "name": "programme",
        "label": "Course or programme",
        "type": "text",
        "required": false,
        "placeholder": "Enter programme or service if relevant"
      },
      {
        "name": "subject",
        "label": "Community service activity",
        "type": "text",
        "required": false,
        "placeholder": "Brief, non-sensitive description"
      },
      {
        "name": "status",
        "label": "Approval status",
        "type": "select",
        "required": true,
        "options": [
          "Official certificate process located",
          "Only general policy located",
          "Institution-specific process unclear",
          "No official process found",
          "Conflicting instructions"
        ]
      },
      {
        "name": "period",
        "label": "Activity period",
        "type": "text",
        "required": false,
        "placeholder": "Enter relevant period if known"
      },
      {
        "name": "sourceUrl",
        "label": "Official institution URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority website"
      },
      {
        "name": "requestType",
        "label": "Certificate request route",
        "type": "select",
        "required": true,
        "options": [
          "Confirm activity approval",
          "Request participation record",
          "Find certificate application route",
          "Clarify signatory or issuing office",
          "Distinguish certificate from academic credit"
        ]
      },
      {
        "name": "question",
        "label": "Question for institution",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe what needs clarification"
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
      "Confirm the responsible institution or managing authority.",
      "Locate the latest official procedure, notice or record.",
      "Check its publication date, scope and amendments.",
      "Ask the public office to clarify missing or conflicting information.",
      "Use only the institution's official application or correction channel.",
      "Retain an acknowledgement and recheck time-sensitive details."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Institution identity and authority",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Approved activity or programme",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Participation evidence requirements",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Certificate issuing office",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Application route and format",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Processing information if published",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Academic credit distinction",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "recordType": "Source and correction log",
      "requiredEvidence": [
        "Official record or policy title",
        "Issuing or managing authority",
        "Jurisdiction or institution covered",
        "Publication or effective date",
        "Official URL",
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
      "question": "Is the public authority identified?",
      "ifYes": "Use its official procedure and records.",
      "ifNo": "Check the district or department directory.",
      "ifUnknown": "Mark authority as unconfirmed."
    },
    {
      "question": "Is the source current?",
      "ifYes": "Record the publication and effective dates.",
      "ifNo": "Search for a replacement or amendment.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does the record apply to this institution?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer rules from another institution.",
      "ifUnknown": "Request institution-specific confirmation."
    },
    {
      "question": "Are conditions explicitly published?",
      "ifYes": "Summarise only the stated conditions.",
      "ifNo": "Mark the requirement unknown.",
      "ifUnknown": "Do not infer a requirement."
    },
    {
      "question": "Does the next step require formal submission?",
      "ifYes": "Direct users to the official channel.",
      "ifNo": "Keep the guide informational.",
      "ifUnknown": "Confirm the process with the office."
    }
  ],
  "faq": [
    {
      "question": "Does this guide contain live government records?",
      "answer": "No. It helps organise public information and official source checks."
    },
    {
      "question": "Can this directory guarantee an inspection result or certificate?",
      "answer": "No. It does not certify a finding, approve participation or guarantee a certificate or outcome."
    },
    {
      "question": "What if the institution's procedure is not published?",
      "answer": "Mark the process as unknown and ask the institution for its current official route."
    },
    {
      "question": "Can a private website establish official requirements?",
      "answer": "No. Private sources are discovery clues only; verify with the issuing public authority."
    },
    {
      "question": "How should conflicting notices be handled?",
      "answer": "Keep both references visible and request clarification from the authority responsible for the record."
    },
    {
      "question": "Does the enquiry builder submit anything?",
      "answer": "No. The builder runs locally and does not transmit an application or complaint."
    },
    {
      "question": "Should personal identifiers be entered?",
      "answer": "No. Avoid passwords, OTPs, bank details, identity numbers and unnecessary personal data."
    },
    {
      "question": "How can outdated information be corrected?",
      "answer": "Use the authority's published contact or grievance channel and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Official authority",
      "test": "A public source identifies the issuing or managing body.",
      "failureLabel": "Authority not confirmed"
    },
    {
      "rule": "Source date",
      "test": "Publication or effective date is captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The record applies to the named institution or facility.",
      "failureLabel": "Scope unknown"
    },
    {
      "rule": "Amendments",
      "test": "Later notices and corrections are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Evidence",
      "test": "No finding, eligibility or certificate is inferred beyond the source.",
      "failureLabel": "Claim exceeds evidence"
    },
    {
      "rule": "Contact",
      "test": "Public contact matches an official authority page.",
      "failureLabel": "Contact requires review"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive information is used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Corrections",
      "test": "Conflicts and missing information remain visible.",
      "failureLabel": "Clarification required"
    }
  ]
};
