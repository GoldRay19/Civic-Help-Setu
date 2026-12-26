export default {
  "id": "district-disability-pension-camp-notice-directory",
  "title": "Public District Disability Pension Camp Notice Directory",
  "summary": "Find official district notices for disability pension facilitation camps, including venue, dates, published service scope and enquiry contacts without assuming eligibility.",
  "focus": "Find official district notices for disability pension facilitation camps, including venue, dates, published service scope and enquiry contacts without assuming eligibility.",
  "jurisdictionNote": "School laboratory arrangements and district facilitation camp notices vary by institution and district. This guide does not confirm access, eligibility, live schedules or government decisions.",
  "steps": [
    {
      "title": "Select the institution or district",
      "detail": "Choose the State, district and institution or locality relevant to the enquiry."
    },
    {
      "title": "Identify the responsible public authority",
      "detail": "Confirm the office responsible for the timetable, facility or camp notice."
    },
    {
      "title": "Locate the official timetable or camp notice",
      "detail": "Use the official institution, district or department website."
    },
    {
      "title": "Capture publication and effective dates",
      "detail": "Record the issuing office, notice title, publication date and effective period."
    },
    {
      "title": "Confirm the programme or facility scope",
      "detail": "Check that the published information applies to the selected institution or camp."
    },
    {
      "title": "Check later revisions and local conditions",
      "detail": "Look for revised timetables, postponements, venue changes or replacement notices."
    },
    {
      "title": "Prepare an interactive enquiry brief",
      "detail": "Use the enquiry builder to organise the location, source and unresolved question."
    },
    {
      "title": "Use the official institution or district contact",
      "detail": "Follow the public contact route published by the responsible authority."
    },
    {
      "title": "Mark unknown details explicitly",
      "detail": "Do not infer access, eligibility, service availability or required documents."
    },
    {
      "title": "Reconfirm before attending",
      "detail": "Recheck time-sensitive dates and arrangements with the institution or district office."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No current timetable or camp notice is found",
      "response": "Mark the information as not located and ask the institution or district office for the current official notice."
    },
    {
      "title": "An old schedule remains online",
      "response": "Mark the schedule historical unless a current source confirms it remains effective."
    },
    {
      "title": "Two official pages show different dates or rules",
      "response": "Keep both references and request clarification from the issuing authority."
    },
    {
      "title": "The institution or camp authority is unclear",
      "response": "Use the district or department directory to identify the competent public office."
    },
    {
      "title": "A private source claims a confirmed date or eligibility",
      "response": "Treat the claim as unverified until confirmed by the public authority."
    },
    {
      "title": "A timetable does not mention the requested session",
      "response": "Mark the requested detail unknown and ask the institution directly."
    },
    {
      "title": "A camp notice has been revised or postponed",
      "response": "Use the latest official notice and retain the earlier one as superseded."
    },
    {
      "title": "A user asks whether eligibility is guaranteed",
      "response": "Explain that the authority alone determines eligibility and any service decision."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and district websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and departments.",
    "District administration website: verify current camp notices and public contacts.",
    "State social welfare or disability welfare department: verify published camp scope and notices.",
    "School, college or education department website: verify institution-specific laboratory schedules and safety rules.",
    "Use the official notice issuer for date, venue and process clarification.",
    "Use CPGRAMS only where the matter falls within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not infer eligibility, access or service availability from a notice that omits those details."
  ],
  "workflow": {
    "heading": "Build an interactive institution or camp enquiry",
    "description": "This session-only builder organises the institution or camp, source and unresolved question. It does not submit an application or confirm access or eligibility.",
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
        "label": "Camp or locality name",
        "type": "text",
        "required": true,
        "placeholder": "Enter official institution or camp name"
      },
      {
        "name": "location",
        "label": "Venue or public landmark",
        "type": "text",
        "required": false,
        "placeholder": "Enter public venue or locality"
      },
      {
        "name": "scope",
        "label": "Published service scope",
        "type": "text",
        "required": false,
        "placeholder": "Enter subject, session or service scope"
      },
      {
        "name": "status",
        "label": "Notice status",
        "type": "select",
        "required": true,
        "options": [
          "Current official camp notice",
          "Past notice only",
          "Revised venue or date notice",
          "No official camp notice found",
          "Conflicting details"
        ]
      },
      {
        "name": "publicationDate",
        "label": "Notice publication date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official district URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority website"
      },
      {
        "name": "topic",
        "label": "Enquiry topic",
        "type": "select",
        "required": true,
        "options": [
          "Confirm camp date and venue",
          "Clarify published service scope",
          "Find official enquiry contact",
          "Ask about document information",
          "Report superseded notice"
        ]
      },
      {
        "name": "question",
        "label": "Question for camp authority",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe what needs confirmation without sensitive details"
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
      "Confirm the responsible institution or district authority.",
      "Locate the latest official timetable or camp notice.",
      "Check its publication date, venue and any revisions.",
      "Ask the public office to clarify missing or conflicting details.",
      "Use only the published official channel for any formal request.",
      "Recheck time-sensitive arrangements before attending."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Camp identity and issuing authority",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Official notice and date",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Venue and schedule",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Published facilitation scope",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Eligibility information if stated",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Public contact and access",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Postponement or correction notice",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "recordType": "Verification history",
      "requiredEvidence": [
        "Official institution or notice name",
        "Issuing or managing authority",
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
      "question": "Is the issuing authority identified?",
      "ifYes": "Use its official notice and contact.",
      "ifNo": "Check district and department directories.",
      "ifUnknown": "Mark the issuer unconfirmed."
    },
    {
      "question": "Is the notice current?",
      "ifYes": "Record the publication and effective dates.",
      "ifNo": "Find a revision or replacement.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does the information apply to the selected institution or camp?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer rules from another location.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Are access or eligibility details explicitly published?",
      "ifYes": "Record only what the notice states.",
      "ifNo": "Mark them unknown.",
      "ifUnknown": "Ask the responsible office."
    },
    {
      "question": "Is a formal application required?",
      "ifYes": "Direct users to the official route.",
      "ifNo": "Keep the guide informational.",
      "ifUnknown": "Confirm the process."
    }
  ],
  "faq": [
    {
      "question": "Does this guide show live timetable or camp status?",
      "answer": "No. It organises published records; current details must be confirmed with the responsible institution or district office."
    },
    {
      "question": "Can a schedule from another institution be reused?",
      "answer": "No. Rules and schedules remain institution-specific."
    },
    {
      "question": "What if a notice is old or revised?",
      "answer": "Check the latest official notice and mark earlier versions as superseded."
    },
    {
      "question": "Does a camp notice guarantee eligibility?",
      "answer": "No. A notice only describes the published camp scope; the authority decides eligibility."
    },
    {
      "question": "Can private listings prove official dates?",
      "answer": "No. Verify dates and conditions with an authority-controlled source."
    },
    {
      "question": "Does the enquiry builder submit a request?",
      "answer": "No. The builder runs locally and does not transmit a request."
    },
    {
      "question": "Should sensitive personal information be entered?",
      "answer": "No. Do not enter identity numbers, diagnoses, bank details, passwords or OTPs."
    },
    {
      "question": "How can outdated details be corrected?",
      "answer": "Use the authority's official contact or grievance route and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "An official source identifies the issuing institution or district office.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The timetable or camp notice covers the selected location.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revisions",
      "test": "Later venue, date or schedule changes are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Eligibility",
      "test": "No eligibility or access guarantee is inferred.",
      "failureLabel": "Claim exceeds evidence"
    },
    {
      "rule": "Contact",
      "test": "Public contact matches an official authority page.",
      "failureLabel": "Contact needs review"
    },
    {
      "rule": "Privacy",
      "test": "No unnecessary personal or sensitive information is requested.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Corrections",
      "test": "Outdated and conflicting records remain visible.",
      "failureLabel": "Clarification required"
    }
  ]
};
