export default {
  "id": "district-sports-ground-maintenance-schedule-directory",
  "title": "Public District Sports Ground Maintenance Schedule Directory",
  "summary": "Find authority-published maintenance calendars, temporary closure notices, public access rules and facility contacts without implying live ground availability.",
  "focus": "Find authority-published maintenance calendars, temporary closure notices, public access rules and facility contacts without implying live ground availability.",
  "jurisdictionNote": "Course language, facility maintenance schedules, access rules and managing authorities vary by centre and district. This guide does not confirm live availability or guarantee access.",
  "steps": [
    {
      "title": "Select district and facility area",
      "detail": "Choose State, district, ward or institution area relevant to the facility."
    },
    {
      "title": "Identify the managing public authority",
      "detail": "Confirm the owner or manager from an official district, municipal or institution source."
    },
    {
      "title": "Locate the current official schedule or profile",
      "detail": "Use the authority-controlled notice, prospectus, facility page or calendar."
    },
    {
      "title": "Capture publication and effective dates",
      "detail": "Record the issuing office, title, publication date and effective period."
    },
    {
      "title": "Check which facility or course the notice covers",
      "detail": "Do not apply one centre's language or ground schedule to another location."
    },
    {
      "title": "Look for revisions, closures or updated prospectuses",
      "detail": "Check later circulars, postponement notices, revised calendars or closure updates."
    },
    {
      "title": "Prepare a focused enquiry interactively",
      "detail": "Use the enquiry builder to organise the location, source and question."
    },
    {
      "title": "Use the official centre or facility contact",
      "detail": "Contact the managing authority using a public channel published on its website."
    },
    {
      "title": "Mark missing information as unknown",
      "detail": "Do not infer course language, operating hours or access from missing information."
    },
    {
      "title": "Reconfirm before planning attendance or use",
      "detail": "Recheck current arrangements directly with the authority before acting."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No current schedule or prospectus is found",
      "response": "Mark the information as not located and ask the district or centre office for the current official record."
    },
    {
      "title": "A notice is past its stated period",
      "response": "Mark the notice historical unless a current source confirms it remains effective."
    },
    {
      "title": "Two official sources list different arrangements",
      "response": "Keep both references and ask the issuing authority which one applies."
    },
    {
      "title": "The facility manager is not identified",
      "response": "Use the district or department directory to identify the managing office."
    },
    {
      "title": "A private listing claims availability or language options",
      "response": "Treat private claims as unverified until the public authority confirms them."
    },
    {
      "title": "A closure or change notice appears after the original schedule",
      "response": "Use the latest official notice and preserve the earlier entry as superseded."
    },
    {
      "title": "A user needs an accessibility or language clarification",
      "response": "Ask the institution or facility directly; do not assume features are available or unavailable."
    },
    {
      "title": "A public contact is no longer working",
      "response": "Check the official authority directory for an alternate public contact and report the stale detail."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate State/UT and district government websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and departments.",
    "District administration website: verify public facility directories and current notices.",
    "Relevant State skill development or training department: confirm course and language prospectuses.",
    "Training centre or facility's official website: verify its own course or maintenance schedule.",
    "Municipal or sports authority website: check closure, maintenance and public access notices.",
    "Use CPGRAMS only where the issue falls within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not rely on third-party schedules or language claims without official confirmation."
  ],
  "workflow": {
    "heading": "Build a centre or facility enquiry",
    "description": "This interactive builder runs in the current page session. It organises a course or facility question and its source trail; it does not confirm live availability or submit a request.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "Enter State and district"
      },
      {
        "name": "facility",
        "label": "Ground or facility name",
        "type": "text",
        "required": true,
        "placeholder": "Use official centre or ground name"
      },
      {
        "name": "locality",
        "label": "Locality or ward",
        "type": "text",
        "required": false,
        "placeholder": "Enter ward or locality"
      },
      {
        "name": "notice",
        "label": "Maintenance or closure notice",
        "type": "text",
        "required": false,
        "placeholder": "Enter notice, course or schedule title"
      },
      {
        "name": "status",
        "label": "Schedule status",
        "type": "select",
        "required": true,
        "options": [
          "Current official schedule located",
          "Temporary closure notice located",
          "Historical schedule only",
          "No official schedule found",
          "Conflicting notices"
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
        "label": "Official facility URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official centre or authority domain"
      },
      {
        "name": "topic",
        "label": "Access or closure question",
        "type": "select",
        "required": true,
        "options": [
          "Confirm maintenance dates",
          "Check closure notice validity",
          "Clarify public access rules",
          "Find ground managing authority",
          "Report outdated schedule"
        ]
      },
      {
        "name": "question",
        "label": "Clarification for facility office",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe what needs confirmation"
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
      "Confirm the managing authority from an official district or department source.",
      "Open the current schedule, course prospectus or closure notice.",
      "Check the publication date and later revisions.",
      "Ask the facility office to clarify missing or conflicting information.",
      "Use the official contact route for final confirmation before travelling or planning.",
      "Retain any public acknowledgement and recheck time-sensitive notices."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Ground identity and managing authority",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Maintenance calendar",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Closure and reopening notices",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Public access and use rules",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Published facility features",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Official contact channel",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Notice revision history",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "recordType": "Verification and correction log",
      "requiredEvidence": [
        "Official name or notice title",
        "Managing or issuing authority",
        "Facility or course scope",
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
      "question": "Is the managing authority confirmed?",
      "ifYes": "Use its official notice and contact route.",
      "ifNo": "Check the district or department directory.",
      "ifUnknown": "Mark ownership as unconfirmed."
    },
    {
      "question": "Is the schedule or prospectus current?",
      "ifYes": "Record its publication and effective dates.",
      "ifNo": "Find a revision or replacement notice.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does it cover the selected facility or course?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer another facility's details.",
      "ifUnknown": "Request specific confirmation."
    },
    {
      "question": "Is language or access information published?",
      "ifYes": "Record exactly what the source confirms.",
      "ifNo": "Mark it unknown.",
      "ifUnknown": "Ask the centre directly."
    },
    {
      "question": "Is the intended date or session confirmed?",
      "ifYes": "Retain the official confirmation.",
      "ifNo": "Do not imply availability.",
      "ifUnknown": "Contact the managing authority."
    }
  ],
  "faq": [
    {
      "question": "Does this guide show live course or ground availability?",
      "answer": "No. It organises published information; current availability must be confirmed with the centre or facility authority."
    },
    {
      "question": "Can a language or schedule be assumed from another centre?",
      "answer": "No. Language and schedule arrangements can vary by institution, course and facility."
    },
    {
      "question": "What if the notice has no date?",
      "answer": "Mark freshness as unknown and ask the issuing office to confirm whether the record remains current."
    },
    {
      "question": "How should revised notices be handled?",
      "answer": "Check the latest official notice and mark older notices as superseded where applicable."
    },
    {
      "question": "Can private listings prove official arrangements?",
      "answer": "No. Verify the details against an authority-controlled source."
    },
    {
      "question": "Does the enquiry builder contact the authority?",
      "answer": "No. The enquiry builder runs locally and does not transmit a request."
    },
    {
      "question": "Should personal details be entered?",
      "answer": "No. Avoid passwords, OTPs, identity numbers, bank details and unnecessary personal information."
    },
    {
      "question": "What if the public contact is outdated?",
      "answer": "Use the official district or department directory to locate an alternate public contact."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "An official source identifies the centre or facility manager.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are recorded.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The schedule applies to the selected centre, course or facility.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revisions",
      "test": "Later closures, changes and amendments are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Availability",
      "test": "No live vacancy, access or language availability is implied.",
      "failureLabel": "Availability not verified"
    },
    {
      "rule": "Contact",
      "test": "Public contact matches an official authority page.",
      "failureLabel": "Contact needs review"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive enquiry information is used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Corrections",
      "test": "Conflicting and outdated records remain visibly flagged.",
      "failureLabel": "Clarification required"
    }
  ]
};
