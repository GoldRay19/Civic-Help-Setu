export default {
  "id": "district-child-protection-unit-contact-service-directory",
  "title": "Government District Child Protection Unit Contact and Service Scope Directory",
  "summary": "Find official district child protection unit contacts, published service responsibilities and safe referral information without collecting child-identifying details.",
  "focus": "Find official district child protection unit contacts, published service responsibilities and safe referral information without collecting child-identifying details.",
  "jurisdictionNote": "Child protection responsibilities, unit structures and referral channels vary by State/UT and district. This guide is not an emergency service. Do not enter or publish child-identifying information.",
  "steps": [
    {
      "title": "Select district jurisdiction",
      "detail": "Select State, district, block or locality relevant to the enquiry."
    },
    {
      "title": "Identify the official unit",
      "detail": "Confirm the unit through a district administration or State child protection department source."
    },
    {
      "title": "Locate the published service scope",
      "detail": "Read the official description of responsibilities and the geographic area covered."
    },
    {
      "title": "Verify public contact details",
      "detail": "Use only public contact channels published by the responsible government office."
    },
    {
      "title": "Understand the referral boundary",
      "detail": "Check whether the unit handles the concern or directs it to another designated service."
    },
    {
      "title": "Choose a safe enquiry topic",
      "detail": "Do not disclose a child's name, address, school, photograph or identifying history in this tool."
    },
    {
      "title": "Use the interactive enquiry builder",
      "detail": "Organise only non-identifying information needed to ask where to seek help."
    },
    {
      "title": "Contact the official unit",
      "detail": "Use the official unit's public channel and follow its instructions."
    },
    {
      "title": "Keep child details out of public notes",
      "detail": "This guide does not store or transmit personal information; avoid entering sensitive details."
    },
    {
      "title": "Recheck contact and service information",
      "detail": "Confirm the current contact route before relying on an older directory entry."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "A unit contact is not published",
      "response": "Mark the contact as unavailable and use the official district administration directory to request the correct public channel."
    },
    {
      "title": "Two district pages list different phone numbers",
      "response": "Keep both official references and ask the district authority to confirm the current number."
    },
    {
      "title": "The concern may involve immediate danger",
      "response": "Do not wait for a directory enquiry; use the locally designated emergency or child-protection response channel immediately."
    },
    {
      "title": "A family is unsure which unit has jurisdiction",
      "response": "Ask the official district unit which authority has responsibility for the location; do not assume cross-district coverage."
    },
    {
      "title": "A private organisation claims to be the district unit",
      "response": "Verify the organisation against the official government directory before treating it as a public unit."
    },
    {
      "title": "The service scope is described only in broad terms",
      "response": "Mark the specific referral question as unresolved and request clarification from the unit."
    },
    {
      "title": "A user starts entering a child's identifying information",
      "response": "Remove identifying details. The tool should contain only broad, non-identifying enquiry context."
    },
    {
      "title": "A contact page appears old",
      "response": "Mark freshness as unknown and verify through a current department page."
    }
  ],
  "sourceHints": [
    "Ministry of Women and Child Development: https://wcd.gov.in/ — locate official child protection policy and department information.",
    "National Portal of India: https://www.india.gov.in/ — find State/UT and district administration websites.",
    "State Women and Child Development department: verify district unit structures and public referral guidance.",
    "District administration website: confirm the unit name, jurisdiction and public contact page.",
    "Use only locally designated emergency and child-protection response channels for urgent safety concerns.",
    "Do not use social media posts or private directories as proof of official unit responsibility.",
    "Check publication and last-verified dates; flag conflicting or stale contacts.",
    "Never collect a child's name, address, school, photograph or identifying case history in this guide."
  ],
  "workflow": {
    "heading": "Prepare a safe, non-identifying enquiry",
    "description": "This local session-only builder helps organise a general question about unit responsibility and public contact routes. Do not enter names, addresses, case histories or any identifying child information.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "State and district only"
      },
      {
        "name": "locality",
        "label": "Locality or block",
        "type": "text",
        "required": false,
        "placeholder": "Block or broad locality; no home address"
      },
      {
        "name": "unit",
        "label": "Unit or office name",
        "type": "text",
        "required": false,
        "placeholder": "Name shown on official source"
      },
      {
        "name": "topic",
        "label": "Public service topic",
        "type": "select",
        "required": true,
        "options": [
          "General unit contact",
          "Published service scope",
          "Referral pathway",
          "Office jurisdiction",
          "Accessibility or communication channel"
        ]
      },
      {
        "name": "contactStatus",
        "label": "Contact status",
        "type": "select",
        "required": true,
        "options": [
          "Official unit profile located",
          "Partial contact information",
          "Outdated contact",
          "No profile found",
          "Conflicting information"
        ]
      },
      {
        "name": "publicationDate",
        "label": "Source publication date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official department URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official government domain"
      },
      {
        "name": "urgency",
        "label": "Urgency category",
        "type": "select",
        "required": true,
        "options": [
          "General information only",
          "Time-sensitive but not immediate danger",
          "Immediate safety concern — use emergency channel now"
        ]
      },
      {
        "name": "question",
        "label": "Question for the unit",
        "type": "textarea",
        "required": false,
        "placeholder": "Ask a general question without identifying a child"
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
      "For immediate danger, use the locally designated emergency or child-protection response channel.",
      "Confirm the district unit through an official government directory.",
      "Read the published service scope and referral instructions.",
      "Ask the unit to clarify jurisdiction or the correct next public contact.",
      "Do not include identifying child details in general enquiries.",
      "Retain only a public acknowledgement reference if the authority provides one."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Unit identity and jurisdiction",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Published service scope",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Official public contacts",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Referral pathways and eligibility",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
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
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Office hours if published",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Source freshness and revisions",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Privacy and correction log",
      "requiredEvidence": [
        "Official source URL",
        "Issuing department or unit",
        "Jurisdiction covered",
        "Publication or last-checked date",
        "Public contact route"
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
      "question": "Is the unit listed by a government source?",
      "ifYes": "Use its published scope and contact.",
      "ifNo": "Do not present it as an official unit.",
      "ifUnknown": "Seek confirmation from the district administration."
    },
    {
      "question": "Is the contact current?",
      "ifYes": "Record the verification date.",
      "ifNo": "Mark it outdated.",
      "ifUnknown": "Ask the department to confirm."
    },
    {
      "question": "Is the enquiry urgent?",
      "ifYes": "Use the designated emergency response route immediately.",
      "ifNo": "Use the public information channel.",
      "ifUnknown": "Err toward immediate local safety support if danger may be present."
    },
    {
      "question": "Does the unit cover this district?",
      "ifYes": "Use the published jurisdiction.",
      "ifNo": "Ask which authority is responsible.",
      "ifUnknown": "Do not infer jurisdiction."
    },
    {
      "question": "Does the enquiry include identifying details?",
      "ifYes": "Remove those details before using this tool.",
      "ifNo": "Proceed with broad, non-identifying context.",
      "ifUnknown": "Do not enter the information."
    }
  ],
  "faq": [
    {
      "question": "Does this directory provide emergency response?",
      "answer": "No. It is an information directory and not an emergency response service."
    },
    {
      "question": "Should I enter a child's name or address?",
      "answer": "No. Do not enter child-identifying details, photographs, school names or sensitive histories."
    },
    {
      "question": "Does every district have the same unit structure?",
      "answer": "No. Unit names, structures and referral responsibilities can differ by State and district."
    },
    {
      "question": "Can a private organisation listing verify a government unit?",
      "answer": "No. Verify the organisation and its role on an official government source."
    },
    {
      "question": "What if the unit's public contact is missing?",
      "answer": "Use the district administration or State department's official contact directory to request the current public route."
    },
    {
      "question": "Does this guide decide whether a report is valid?",
      "answer": "No. The responsible authority determines its process and response."
    },
    {
      "question": "Can this tool contact the unit?",
      "answer": "No. The enquiry builder works locally and does not send information."
    },
    {
      "question": "What if the matter is urgent?",
      "answer": "Use the locally designated emergency or child-protection channel immediately; do not wait for this directory."
    }
  ],
  "verificationRules": [
    {
      "rule": "Official status",
      "test": "The unit is named on an official government source.",
      "failureLabel": "Official status not confirmed"
    },
    {
      "rule": "Jurisdiction",
      "test": "The district or geographic scope is explicitly stated.",
      "failureLabel": "Jurisdiction unknown"
    },
    {
      "rule": "Contact",
      "test": "The public contact is present on a current department page.",
      "failureLabel": "Contact needs recheck"
    },
    {
      "rule": "Service scope",
      "test": "Responsibilities are quoted or summarised from an official description.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Urgency",
      "test": "Immediate safety concerns are directed to locally designated urgent channels.",
      "failureLabel": "Urgent route missing"
    },
    {
      "rule": "Privacy",
      "test": "No child-identifying information is requested or stored.",
      "failureLabel": "Remove identifying details"
    },
    {
      "rule": "Freshness",
      "test": "Publication or verification dates are displayed.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Corrections",
      "test": "Conflicting and outdated details remain visibly flagged.",
      "failureLabel": "Correction required"
    }
  ]
};
