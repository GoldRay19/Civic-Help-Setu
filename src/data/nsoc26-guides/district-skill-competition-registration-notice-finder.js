export default {
  "id": "district-skill-competition-registration-notice-finder",
  "title": "Public District Skill Competition Registration Notice Finder",
  "summary": "Discover official government-supported skill competition notices, eligibility text, registration channels and dates without inventing deadlines or promising participation.",
  "focus": "Discover official government-supported skill competition notices, eligibility text, registration channels and dates without inventing deadlines or promising participation.",
  "jurisdictionNote": "Competition notices, registration periods, public transport assets and maintenance responsibilities vary by district and agency. This guide does not guarantee eligibility, registration, repair timing or access.",
  "steps": [
    {
      "title": "Choose the district and locality",
      "detail": "Select the State, district, ward or public facility area relevant to the enquiry."
    },
    {
      "title": "Identify the asset owner or organiser",
      "detail": "Confirm the public body responsible for the competition, shelter or road asset."
    },
    {
      "title": "Locate the official notice or maintenance route",
      "detail": "Use an authority-controlled notice, asset directory or maintenance page."
    },
    {
      "title": "Capture source publication details",
      "detail": "Record the issuing office, notice title, publication date and effective period."
    },
    {
      "title": "Confirm the relevant scope and category",
      "detail": "Check that the notice or asset record applies to the selected location and category."
    },
    {
      "title": "Check for revisions or changed conditions",
      "detail": "Look for revised eligibility, postponed events, transferred assets or updated procedures."
    },
    {
      "title": "Prepare an interactive enquiry brief",
      "detail": "Use the builder to organise the location, source and unresolved question."
    },
    {
      "title": "Use the official public channel",
      "detail": "Follow the official registration or maintenance route published by the authority."
    },
    {
      "title": "Keep observations factual and non-identifying",
      "detail": "Describe only observable public information; do not name individuals or speculate about cause."
    },
    {
      "title": "Reconfirm before acting",
      "detail": "Recheck dates, contact details and current instructions before travelling or submitting."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official notice or maintenance route is found",
      "response": "Mark the route as not located and ask the district or department office for the current official information."
    },
    {
      "title": "A notice is older than the stated registration or service period",
      "response": "Mark it expired or historical unless a current notice confirms otherwise."
    },
    {
      "title": "Two official pages show different details",
      "response": "Preserve both references and ask the issuing authority which one applies."
    },
    {
      "title": "A third-party page claims a confirmed deadline or repair date",
      "response": "Treat the date or promise as unverified until confirmed by the responsible public body."
    },
    {
      "title": "The asset may belong to another agency",
      "response": "Ask the district or transport authority to confirm ownership before directing a report."
    },
    {
      "title": "The structure appears unsafe to approach",
      "response": "Keep a safe distance and use the locally designated urgent safety channel."
    },
    {
      "title": "The public contact is outdated",
      "response": "Check the official department directory for an alternate public contact and report the stale entry."
    },
    {
      "title": "A user asks for a guarantee of registration or repair",
      "response": "Explain that the authority alone determines registration, eligibility, repair timing and outcomes."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and district websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and responsible departments.",
    "District administration website: verify competition notices, public assets and local contacts.",
    "State skill development or training department: verify official competition eligibility and registration notices.",
    "Municipal authority: check public shelter maintenance and grievance channels.",
    "Transport authority or road-owning agency: confirm shelter asset ownership and maintenance responsibility.",
    "Use CPGRAMS only where the matter falls within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not rely on private event listings or informal repair promises as official confirmation."
  ],
  "workflow": {
    "heading": "Build an interactive public service enquiry",
    "description": "This session-only builder organises the notice or public asset, its official source and the unresolved question. It does not submit a registration or repair request.",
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
        "label": "Competition or event name",
        "type": "text",
        "required": true,
        "placeholder": "Enter ward or locality"
      },
      {
        "name": "recordName",
        "label": "Skill category",
        "type": "text",
        "required": false,
        "placeholder": "Use the official event or shelter name"
      },
      {
        "name": "category",
        "label": "Organising institution",
        "type": "text",
        "required": false,
        "placeholder": "Skill category or visible issue"
      },
      {
        "name": "status",
        "label": "Notice status",
        "type": "select",
        "required": true,
        "options": [
          "Current official notice located",
          "Registration period closed",
          "Revised notice found",
          "No official notice found",
          "Conflicting dates or eligibility"
        ]
      },
      {
        "name": "date",
        "label": "Publication date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official notice URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority website"
      },
      {
        "name": "topic",
        "label": "Registration enquiry topic",
        "type": "select",
        "required": true,
        "options": [
          "Confirm registration deadline",
          "Clarify eligibility wording",
          "Find official registration channel",
          "Confirm competition venue",
          "Find organiser contact"
        ]
      },
      {
        "name": "question",
        "label": "Question for organiser",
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
      "Confirm the organiser or asset owner using an official directory.",
      "Locate the latest notice or maintenance procedure.",
      "Check publication dates, scope and later amendments.",
      "Ask the responsible public office to clarify missing information.",
      "Use only the official registration or maintenance channel.",
      "Retain the acknowledgement and recheck time-sensitive details."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Competition and issuing authority",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Official notice and publication date",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Eligibility and category text",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Registration channel and dates",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Venue and participation conditions",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Correction or postponement notice",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Public organiser contact",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "recordType": "Verification history",
      "requiredEvidence": [
        "Official notice or asset name",
        "Issuing or managing authority",
        "Geographic scope",
        "Publication or observation date",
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
      "question": "Is the responsible authority confirmed?",
      "ifYes": "Use its official notice and contact route.",
      "ifNo": "Check district and department directories.",
      "ifUnknown": "Mark ownership as unconfirmed."
    },
    {
      "question": "Is the notice or process current?",
      "ifYes": "Record its publication and effective dates.",
      "ifNo": "Find a revised notice.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does the record cover this locality or category?",
      "ifYes": "Use only the stated scope.",
      "ifNo": "Do not extrapolate.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Is the information an official notice or observation?",
      "ifYes": "Label it according to its source.",
      "ifNo": "Keep it as a community observation.",
      "ifUnknown": "Do not present it as official."
    },
    {
      "question": "Is there an immediate safety concern?",
      "ifYes": "Use the local urgent safety channel.",
      "ifNo": "Use the standard enquiry route.",
      "ifUnknown": "Seek local safety guidance."
    }
  ],
  "faq": [
    {
      "question": "Does the finder show live registration or repair status?",
      "answer": "No. It helps locate official information; current status must be confirmed with the organiser or asset owner."
    },
    {
      "question": "Can a deadline be copied from an old notice?",
      "answer": "No. Use only the current official notice and verify amendments."
    },
    {
      "question": "What if the public asset owner is uncertain?",
      "answer": "Mark ownership as unknown and ask the district or transport authority to confirm."
    },
    {
      "question": "Can a private page guarantee an official outcome?",
      "answer": "No. Only the responsible authority can confirm deadlines, eligibility or repair schedules."
    },
    {
      "question": "How should unsafe structures be handled?",
      "answer": "Keep away from unsafe structures and use the locally designated urgent safety route."
    },
    {
      "question": "Does this guide submit a registration or repair request?",
      "answer": "No. The builder runs locally and does not submit a request."
    },
    {
      "question": "Should personal details be entered?",
      "answer": "No. Avoid identity numbers, passwords, OTPs, bank details and unnecessary personal information."
    },
    {
      "question": "How can outdated information be corrected?",
      "answer": "Use the authority's official contact or grievance route and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "An official source identifies the organiser or asset owner.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The source applies to the selected locality and category.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revisions",
      "test": "Later amendments, closures or postponements are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Claims",
      "test": "No eligibility, registration or repair outcome is guaranteed.",
      "failureLabel": "Claim exceeds evidence"
    },
    {
      "rule": "Contact",
      "test": "Public contact matches an official authority page.",
      "failureLabel": "Contact needs review"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive details are used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Correction",
      "test": "Conflicting and outdated records remain flagged.",
      "failureLabel": "Clarification required"
    }
  ]
};
