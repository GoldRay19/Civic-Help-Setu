export default {
  "id": "district-museum-school-outreach-programme-enquiry",
  "title": "Public District Museum School Outreach Programme Enquiry",
  "summary": "Discover official museum education programmes, guided learning and travelling exhibition notices, with source-linked dates and public enquiry contacts.",
  "focus": "Discover official museum education programmes, guided learning and travelling exhibition notices, with source-linked dates and public enquiry contacts.",
  "jurisdictionNote": "Institutional safety procedures, programme scope and participation conditions vary by institution and district. This guide does not submit a complaint, guarantee participation or replace immediate local safety reporting.",
  "steps": [
    {
      "title": "Select the institution jurisdiction",
      "detail": "Choose the State, district and institution relevant to the enquiry."
    },
    {
      "title": "Identify the responsible institution",
      "detail": "Confirm which public institution or department manages the workshop or programme."
    },
    {
      "title": "Locate the official safety or programme notice",
      "detail": "Use an official institution, district or department website."
    },
    {
      "title": "Capture source and publication details",
      "detail": "Record the issuing office, notice title, publication date and effective period."
    },
    {
      "title": "Confirm the relevant department or programme scope",
      "detail": "Check that the procedure or programme applies to the selected institution and department."
    },
    {
      "title": "Check current dates and amendments",
      "detail": "Look for revised notices, cancellations, postponements or updated safety instructions."
    },
    {
      "title": "Prepare a focused enquiry interactively",
      "detail": "Use the enquiry builder to organise the location, source and unresolved question."
    },
    {
      "title": "Use the official public contact route",
      "detail": "Contact the institution using a public channel published on its official website."
    },
    {
      "title": "Keep observations separate from official findings",
      "detail": "Do not name individuals or present personal observations as official findings."
    },
    {
      "title": "Reconfirm before attending or taking action",
      "detail": "Recheck time-sensitive details and urgent safety instructions with the institution."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No institution-specific route is published",
      "response": "Mark the route unknown and ask the institution's administration for the current official process."
    },
    {
      "title": "The department and central office provide different contacts",
      "response": "Keep both official references and ask the institution to confirm the responsible office."
    },
    {
      "title": "A notice has expired or been postponed",
      "response": "Mark the notice historical or superseded and look for a current official update."
    },
    {
      "title": "A third-party listing claims a programme or safety process",
      "response": "Treat the claim as unverified until confirmed by the institution."
    },
    {
      "title": "The equipment issue may present an immediate hazard",
      "response": "Keep away from unsafe equipment and use the institution's immediate local safety reporting process."
    },
    {
      "title": "A school asks whether participation is guaranteed",
      "response": "Explain that programme dates and participation must be confirmed by the museum or institution."
    },
    {
      "title": "A public contact is no longer working",
      "response": "Check the institution's official contact directory for an alternate route and report the stale entry."
    },
    {
      "title": "The programme or safety scope is unclear",
      "response": "Ask the responsible department to clarify scope; do not assume permission or coverage."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate State/UT and district government websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover official public services.",
    "District administration website: identify the responsible public institution and department.",
    "Polytechnic or technical education department website: verify workshop safety and grievance procedures.",
    "Museum or culture department website: verify official education programme notices and public contacts.",
    "Use the institution's own current notice for programme dates and participation conditions.",
    "For urgent equipment hazards, follow the institution's immediate local safety reporting route.",
    "Do not rely on third-party event listings or unofficial safety claims."
  ],
  "workflow": {
    "heading": "Prepare an institution enquiry",
    "description": "This interactive builder runs locally in the current page session. It organises a factual, non-sensitive enquiry and does not submit a complaint or reserve participation.",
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
        "label": "Museum name",
        "type": "text",
        "required": true,
        "placeholder": "Use official institution name"
      },
      {
        "name": "department",
        "label": "School or learning programme",
        "type": "text",
        "required": false,
        "placeholder": "Workshop, department or programme office"
      },
      {
        "name": "subject",
        "label": "Programme format",
        "type": "text",
        "required": false,
        "placeholder": "Equipment category or programme format"
      },
      {
        "name": "status",
        "label": "Notice status",
        "type": "select",
        "required": true,
        "options": [
          "Current official programme notice",
          "Past programme only",
          "Dates or scope unclear",
          "No official programme found",
          "Conflicting notices"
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
        "label": "Official museum URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official institution domain"
      },
      {
        "name": "topic",
        "label": "Enquiry topic",
        "type": "select",
        "required": true,
        "options": [
          "Find school outreach programme",
          "Confirm event dates",
          "Ask about travelling exhibition",
          "Clarify group participation rules",
          "Find museum education contact"
        ]
      },
      {
        "name": "question",
        "label": "Question for education office",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the issue without naming individuals"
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
      "Confirm the institution and responsible department.",
      "Locate the current official procedure or programme notice.",
      "Check the scope, publication date and any later revision.",
      "For an immediate hazard, use the institution's local urgent safety route.",
      "Ask the public office to clarify missing or conflicting information.",
      "Retain an acknowledgement and recheck time-sensitive details."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Museum identity and authority",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Education programme notice",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Programme format and audience",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Event dates and venue",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Participation conditions",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Official enquiry contact",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Postponement and correction notices",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "recordType": "Verification log",
      "requiredEvidence": [
        "Official institution or notice name",
        "Responsible department",
        "Published scope",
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
      "question": "Is the responsible institution identified?",
      "ifYes": "Use its official contact and procedure.",
      "ifNo": "Check the district or department directory.",
      "ifUnknown": "Mark the institution as unconfirmed."
    },
    {
      "question": "Is the notice or procedure current?",
      "ifYes": "Record the publication date.",
      "ifNo": "Find a current revision.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does it cover the selected department or programme?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer another department's rules.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Is there an immediate safety risk?",
      "ifYes": "Use the institution's urgent local safety process.",
      "ifNo": "Use the standard enquiry route.",
      "ifUnknown": "Seek immediate local guidance before approaching."
    },
    {
      "question": "Is participation or access guaranteed?",
      "ifYes": "Only if the authority explicitly confirms it.",
      "ifNo": "Explain that confirmation is required.",
      "ifUnknown": "Do not imply availability."
    }
  ],
  "faq": [
    {
      "question": "Does this guide file a safety complaint or programme request?",
      "answer": "No. The builder prepares a local enquiry and does not transmit it."
    },
    {
      "question": "What if no official contact is listed?",
      "answer": "Ask the institution's administration or district directory for the current public contact route."
    },
    {
      "question": "Can a private listing prove an official programme?",
      "answer": "No. Verify dates and programme details with the museum or public institution."
    },
    {
      "question": "How should urgent hazards be handled?",
      "answer": "Keep away from unsafe equipment and follow the institution's immediate local safety process."
    },
    {
      "question": "Does a notice guarantee participation or access?",
      "answer": "No. Availability, permission and participation must be confirmed by the responsible institution."
    },
    {
      "question": "What if a notice is outdated?",
      "answer": "Mark it historical and check for a later official notice."
    },
    {
      "question": "Should personal information be entered?",
      "answer": "No. Avoid identity numbers, passwords, OTPs, bank details and unnecessary personal information."
    },
    {
      "question": "How can incorrect information be reported?",
      "answer": "Use the institution's official contact or grievance route and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Institution",
      "test": "An official source identifies the institution and managing department.",
      "failureLabel": "Institution not confirmed"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Scope",
      "test": "The notice applies to the selected department or programme.",
      "failureLabel": "Scope unknown"
    },
    {
      "rule": "Urgent safety",
      "test": "Immediate hazards are directed to local urgent reporting.",
      "failureLabel": "Urgent route missing"
    },
    {
      "rule": "Participation",
      "test": "No access or participation guarantee is implied.",
      "failureLabel": "Availability unconfirmed"
    },
    {
      "rule": "Contact",
      "test": "Public contact matches an official institution page.",
      "failureLabel": "Contact needs review"
    },
    {
      "rule": "Privacy",
      "test": "No unnecessary personal details or individual names are collected.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Corrections",
      "test": "Outdated and conflicting records remain visible.",
      "failureLabel": "Clarification required"
    }
  ]
};
