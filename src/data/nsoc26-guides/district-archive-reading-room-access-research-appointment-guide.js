export default {
  "id": "district-archive-reading-room-access-research-appointment-guide",
  "title": "Public District Archive Reading Room Access and Research Appointment Guide",
  "summary": "Help researchers locate official archive reading-room access instructions, appointment channels, catalogue links and published restrictions without implying guaranteed access to restricted records.",
  "focus": "Help researchers locate official archive reading-room access instructions, appointment channels, catalogue links and published restrictions without implying guaranteed access to restricted records.",
  "jurisdictionNote": "Archive access restrictions, appointment procedures and public support centre services vary by authority and institution. This guide does not reserve appointments, guarantee access or establish eligibility.",
  "steps": [
    {
      "title": "Select the district and repository",
      "detail": "Choose the State, district and public institution relevant to the enquiry."
    },
    {
      "title": "Identify the managing archive or centre",
      "detail": "Confirm which public authority manages the archive or support centre."
    },
    {
      "title": "Locate the official policy or service profile",
      "detail": "Use an authority-controlled policy, catalogue, centre profile or notice."
    },
    {
      "title": "Capture publication and effective dates",
      "detail": "Record the issuing office, title, publication date and effective period."
    },
    {
      "title": "Confirm the collection or service scope",
      "detail": "Check that the service or reading-room policy applies to the named centre or collection."
    },
    {
      "title": "Review restrictions and later amendments",
      "detail": "Look for revised access rules, changed service schedules or restrictions."
    },
    {
      "title": "Prepare an interactive research or service enquiry",
      "detail": "Use the enquiry builder to organise the location, source and unresolved question."
    },
    {
      "title": "Use the official public contact route",
      "detail": "Follow the public appointment or enquiry route published by the authority."
    },
    {
      "title": "Mark unknown or restricted details clearly",
      "detail": "Do not assume restricted collections are accessible or unlisted services are unavailable."
    },
    {
      "title": "Reconfirm before travelling or planning research",
      "detail": "Recheck current access conditions, schedules and contact details before visiting."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official access or service policy is found",
      "response": "Mark the policy as not located and ask the managing authority where current instructions are published."
    },
    {
      "title": "A catalogue lists a collection but no access conditions",
      "response": "Do not infer access from catalogue presence; ask the archive for its published reading-room rules."
    },
    {
      "title": "A policy is older than the current year",
      "response": "Mark the policy for review and request confirmation of the current version."
    },
    {
      "title": "A private vendor is presented alongside public services",
      "response": "Separate government-supported centre services from private commercial offers."
    },
    {
      "title": "Two official sources show different opening hours",
      "response": "Keep both official references and ask the authority which hours currently apply."
    },
    {
      "title": "A collection may be restricted or fragile",
      "response": "Respect published restrictions and ask the archive about authorised access; do not imply permission."
    },
    {
      "title": "A centre's service or training schedule is unclear",
      "response": "Mark the service detail unknown and request a centre-specific clarification."
    },
    {
      "title": "The public contact is outdated",
      "response": "Use the authority's official directory for an alternate public contact and report the stale entry."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate State/UT and district authority websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover official services and departments.",
    "District administration website: locate archive and public institution directories.",
    "State archives department: verify reading-room policies, catalogues and restrictions.",
    "District archive or repository website: check current appointment, access and opening-hour instructions.",
    "State handloom, textiles or industries department: verify public artisan centre services and notices.",
    "Use only authority-published source material for access conditions and public service claims.",
    "Do not treat catalogue presence as permission to access restricted or fragile records."
  ],
  "workflow": {
    "heading": "Build an interactive archive or centre enquiry",
    "description": "This session-only builder organises the institution, policy source and unresolved question. It does not submit an appointment request or guarantee access to a collection or service.",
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
        "label": "Archive or repository name",
        "type": "text",
        "required": true,
        "placeholder": "Use official archive or centre name"
      },
      {
        "name": "subject",
        "label": "Collection or record topic",
        "type": "text",
        "required": false,
        "placeholder": "Collection, craft or service category"
      },
      {
        "name": "accessType",
        "label": "Reading-room access type",
        "type": "text",
        "required": false,
        "placeholder": "Appointment, reading room, training or support"
      },
      {
        "name": "status",
        "label": "Policy status",
        "type": "select",
        "required": true,
        "options": [
          "Current access policy located",
          "Appointment route located",
          "Older policy only",
          "No official instructions found",
          "Restrictions need confirmation"
        ]
      },
      {
        "name": "publicationDate",
        "label": "Policy publication date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official archive URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority website"
      },
      {
        "name": "topic",
        "label": "Research enquiry topic",
        "type": "select",
        "required": true,
        "options": [
          "Find reading-room appointment route",
          "Confirm public opening hours",
          "Locate official catalogue",
          "Clarify identification requirements",
          "Ask about restricted or fragile records"
        ]
      },
      {
        "name": "question",
        "label": "Question for archive office",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe what needs clarification without sensitive details"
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
      "Confirm the archive or centre's managing authority.",
      "Locate the latest official access policy or service profile.",
      "Check publication date, scope and any restrictions.",
      "Ask the authority to clarify appointment or service details.",
      "Use only the official public enquiry or appointment channel.",
      "Reconfirm opening hours and access conditions before visiting."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Archive identity and managing authority",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Reading-room access policy",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Appointment channel and procedure",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Public catalogue and collection scope",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Identification requirements if published",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Restrictions for fragile or restricted records",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Public contact and opening hours",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "recordType": "Policy revision and verification history",
      "requiredEvidence": [
        "Official institution or policy title",
        "Managing authority",
        "Collection or service scope",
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
      "question": "Is the managing authority identified?",
      "ifYes": "Use its official policy and contact route.",
      "ifNo": "Check the district or State department directory.",
      "ifUnknown": "Mark the authority as unconfirmed."
    },
    {
      "question": "Is the policy current?",
      "ifYes": "Record publication and effective dates.",
      "ifNo": "Find a replacement or amendment.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does the policy cover the requested collection or service?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer rules from another institution.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Are restrictions published?",
      "ifYes": "Summarise them with the source.",
      "ifNo": "Do not assume unrestricted access.",
      "ifUnknown": "Ask the archive."
    },
    {
      "question": "Is an appointment required?",
      "ifYes": "Use the official appointment channel.",
      "ifNo": "Follow the published access rules.",
      "ifUnknown": "Confirm before travelling."
    }
  ],
  "faq": [
    {
      "question": "Does a catalogue entry guarantee access?",
      "answer": "No. Access depends on the archive's current published policy and any required approval."
    },
    {
      "question": "Can this guide book an appointment?",
      "answer": "No. It helps prepare an enquiry; appointments must be requested through the official channel."
    },
    {
      "question": "What if a collection is restricted?",
      "answer": "Follow the archive's published restriction and ask the authority about authorised access."
    },
    {
      "question": "Can private vendors be treated as public centres?",
      "answer": "No. Public support services and private offers must be clearly distinguished."
    },
    {
      "question": "What if the policy has no current date?",
      "answer": "Mark freshness as unknown and ask the managing authority for the current policy."
    },
    {
      "question": "Does the enquiry builder submit a request?",
      "answer": "No. The builder runs locally and does not transmit an appointment request."
    },
    {
      "question": "Should personal or research-sensitive details be entered?",
      "answer": "Use only the minimum non-sensitive context needed; do not enter credentials or personal identifiers."
    },
    {
      "question": "How can outdated access details be corrected?",
      "answer": "Use the official archive or department contact route and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "An official source identifies the archive or centre manager.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The policy applies to the selected collection or service.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Restrictions",
      "test": "Published access restrictions are preserved and not bypassed.",
      "failureLabel": "Restriction status unknown"
    },
    {
      "rule": "Appointments",
      "test": "No appointment or access guarantee is implied.",
      "failureLabel": "Access unconfirmed"
    },
    {
      "rule": "Public versus private",
      "test": "Government services are separated from private vendor offers.",
      "failureLabel": "Service type unclear"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive enquiry information is used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Corrections",
      "test": "Outdated and conflicting details remain visible.",
      "failureLabel": "Clarification required"
    }
  ]
};
