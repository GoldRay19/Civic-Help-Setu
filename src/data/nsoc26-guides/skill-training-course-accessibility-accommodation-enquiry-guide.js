export default {
  "id": "skill-training-course-accessibility-accommodation-enquiry-guide",
  "title": "Government Skill Training Course Accessibility and Accommodation Enquiry Guide",
  "summary": "Help learners enquire about published accessibility features, accessible learning materials and reasonable accommodation at public training centres without asking for diagnoses or sensitive health details.",
  "focus": "Help learners enquire about published accessibility features, accessible learning materials and reasonable accommodation at public training centres without asking for diagnoses or sensitive health details.",
  "jurisdictionNote": "Accessibility features and accommodation processes vary by public training centre, course and location. Unknown features must remain unknown until confirmed. This guide does not request diagnoses or make eligibility determinations.",
  "steps": [
    {
      "title": "Select the training jurisdiction",
      "detail": "Choose State, district and the centre location relevant to the course."
    },
    {
      "title": "Identify the public training provider",
      "detail": "Confirm which public body or institution manages the training centre."
    },
    {
      "title": "Locate the official centre profile",
      "detail": "Use the provider or department's authority-controlled profile and notices."
    },
    {
      "title": "Review published accessibility information",
      "detail": "Check each published feature separately, such as step-free access, accessible toilets or learning formats."
    },
    {
      "title": "Check the course and facility scope",
      "detail": "Confirm that the information applies to the selected centre and course."
    },
    {
      "title": "Identify missing or unknown features",
      "detail": "Unknown information is not proof that a feature is present or absent."
    },
    {
      "title": "Prepare an accessible enquiry interactively",
      "detail": "Use the builder to prepare a neutral question about access or communication arrangements."
    },
    {
      "title": "Use the provider's public contact route",
      "detail": "Use the public contact or alternate communication channel published by the provider."
    },
    {
      "title": "Avoid unnecessary sensitive disclosure",
      "detail": "Do not enter diagnoses, medical histories, identity numbers or sensitive personal records."
    },
    {
      "title": "Reconfirm arrangements before enrolment or attendance",
      "detail": "Confirm practical arrangements directly with the centre before relying on them."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No accessibility information is published",
      "response": "Mark each feature unknown and ask the training provider for current details."
    },
    {
      "title": "A centre profile lists some but not all features",
      "response": "Record only the features explicitly published and ask about the missing ones."
    },
    {
      "title": "Two pages show different facility details",
      "response": "Keep both official references and request centre-specific clarification."
    },
    {
      "title": "A learner needs an alternate communication format",
      "response": "Ask the centre for an accessible contact or alternate format listed in its official channels."
    },
    {
      "title": "A private provider claims an accommodation is guaranteed",
      "response": "Do not rely on a guarantee from an unofficial source; confirm the process with the public provider."
    },
    {
      "title": "The course and centre have different facilities",
      "response": "Do not transfer facility details from one location or course to another."
    },
    {
      "title": "The public contact channel is inaccessible",
      "response": "Look for an official email, office contact or alternate communication method."
    },
    {
      "title": "A user begins entering a diagnosis",
      "response": "Remove the diagnosis and use a neutral functional access question instead."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and department websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public training services and providers.",
    "State skill development or vocational training department: verify centre profiles and course notices.",
    "Public training centre website: confirm facility details, course formats and public contact methods.",
    "Use official accessibility policies and provider notices for accommodation process information.",
    "Ask the centre about missing features; do not infer absence from a blank profile.",
    "Use alternate official communication methods where published.",
    "Do not collect diagnoses or sensitive health details in public enquiry tools."
  ],
  "workflow": {
    "heading": "Build an accessible training-centre enquiry",
    "description": "This session-only interactive builder prepares a neutral question about facilities, learning materials or communication arrangements. Do not enter a diagnosis or sensitive health information; the builder does not submit a request.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "Enter State and district"
      },
      {
        "name": "centre",
        "label": "Training centre name",
        "type": "text",
        "required": true,
        "placeholder": "Use official training centre name"
      },
      {
        "name": "course",
        "label": "Course or trade",
        "type": "text",
        "required": false,
        "placeholder": "Enter course or trade"
      },
      {
        "name": "feature",
        "label": "Accessibility feature to confirm",
        "type": "text",
        "required": true,
        "placeholder": "For example, step-free access or accessible material format"
      },
      {
        "name": "status",
        "label": "Centre information status",
        "type": "select",
        "required": true,
        "options": [
          "Accessibility features officially listed",
          "Partial facility information",
          "Centre confirmation required",
          "No official information found",
          "Conflicting information"
        ]
      },
      {
        "name": "publicationDate",
        "label": "Profile publication date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official centre URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official provider website"
      },
      {
        "name": "topic",
        "label": "Communication or access topic",
        "type": "select",
        "required": true,
        "options": [
          "Confirm step-free access",
          "Ask about accessible learning materials",
          "Clarify communication support",
          "Ask about accommodation request route",
          "Find alternate enquiry format"
        ]
      },
      {
        "name": "question",
        "label": "Question for training provider",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the access arrangement to confirm without sharing a diagnosis"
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
      "Confirm the training centre and managing authority.",
      "Locate the current centre profile and course information.",
      "Record only accessibility features explicitly published.",
      "Ask the provider about missing features or alternate formats.",
      "Use an official accessible contact method where available.",
      "Confirm practical arrangements directly before enrolment or attendance."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Training centre identity and authority",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Published accessibility features",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Course and learning material formats",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Communication support options",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Accommodation enquiry process",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Accessible contact methods",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Source freshness and corrections",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Privacy and non-discrimination guidance",
      "requiredEvidence": [
        "Official centre or course name",
        "Managing authority",
        "Feature or service description",
        "Publication or verification date",
        "Official source URL",
        "Accessible public contact route"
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
      "question": "Is the training provider identified?",
      "ifYes": "Use its official centre profile.",
      "ifNo": "Check the State department directory.",
      "ifUnknown": "Mark the provider as unconfirmed."
    },
    {
      "question": "Is the accessibility feature published?",
      "ifYes": "Record the exact source and date.",
      "ifNo": "Mark it unknown and ask the centre.",
      "ifUnknown": "Do not infer presence or absence."
    },
    {
      "question": "Does the detail apply to this course and location?",
      "ifYes": "Use the stated scope.",
      "ifNo": "Do not transfer another centre's details.",
      "ifUnknown": "Request course-specific confirmation."
    },
    {
      "question": "Is an accommodation request route published?",
      "ifYes": "Use the provider's stated route.",
      "ifNo": "Ask the public office for an alternate contact.",
      "ifUnknown": "Mark the process unconfirmed."
    },
    {
      "question": "Does the enquiry include sensitive health information?",
      "ifYes": "Remove it and use a neutral functional access question.",
      "ifNo": "Proceed with minimum necessary details.",
      "ifUnknown": "Do not enter it."
    }
  ],
  "faq": [
    {
      "question": "Does this guide assess disability or eligibility?",
      "answer": "No. It helps prepare an enquiry and does not assess disability, eligibility or accommodation entitlement."
    },
    {
      "question": "Should a learner disclose a diagnosis here?",
      "answer": "No. Do not enter diagnoses, medical histories or sensitive health details."
    },
    {
      "question": "Does a published feature guarantee it is currently available?",
      "answer": "No. Confirm the feature and arrangements directly with the centre before relying on them."
    },
    {
      "question": "What if accessibility information is missing?",
      "answer": "Mark it unknown and ask the training provider using an official contact route."
    },
    {
      "question": "Can features be assumed from another centre?",
      "answer": "No. Facilities and course arrangements can differ by centre and location."
    },
    {
      "question": "Does the enquiry builder send a request?",
      "answer": "No. The builder runs locally and does not transmit a request."
    },
    {
      "question": "What if the website itself is inaccessible?",
      "answer": "Use an alternate official phone, email or in-person channel if published by the provider."
    },
    {
      "question": "How can outdated information be corrected?",
      "answer": "Use the official department or centre contact route and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Provider",
      "test": "An official source identifies the centre and managing authority.",
      "failureLabel": "Provider unknown"
    },
    {
      "rule": "Feature evidence",
      "test": "Each accessibility feature has its own official source or confirmation.",
      "failureLabel": "Feature unverified"
    },
    {
      "rule": "Course scope",
      "test": "The detail applies to the selected course and location.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Freshness",
      "test": "Publication or last-verified dates are displayed.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Accommodation route",
      "test": "Only the provider's published request process is described.",
      "failureLabel": "Process not confirmed"
    },
    {
      "rule": "Accessibility",
      "test": "Alternate contact formats are identified where officially available.",
      "failureLabel": "Alternate route unknown"
    },
    {
      "rule": "Privacy",
      "test": "No diagnosis or sensitive health information is requested.",
      "failureLabel": "Remove sensitive details"
    },
    {
      "rule": "Corrections",
      "test": "Missing and conflicting details remain visibly flagged.",
      "failureLabel": "Clarification required"
    }
  ]
};
