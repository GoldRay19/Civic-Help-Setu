export default {
  "id": "district-government-auditorium-booking-rule-directory",
  "title": "Public District Government Auditorium Booking Rule Directory",
  "summary": "Explore how to verify public auditorium ownership, published booking rules, charges, accessibility information and official enquiry channels without implying live availability or confirmed reservations.",
  "focus": "A venue discovery and booking-rule research workspace for community groups, organisers and residents.",
  "jurisdictionNote": "Auditoriums may be managed by district administrations, municipalities, development authorities, cultural departments or public institutions. Venue ownership, permitted use, charges, deposits, lead times and accessibility arrangements must be confirmed from the current official notice or managing authority.",
  "steps": [
    {
      "title": "Choose the district and locality",
      "detail": "Start with the district, municipality, ward or public institution area. Do not assume a venue belongs to the nearest municipal body."
    },
    {
      "title": "Identify the managing authority",
      "detail": "Check the venue page, government order, property directory or official contact page to identify the office responsible for the auditorium."
    },
    {
      "title": "Open the latest booking rules",
      "detail": "Locate the current official booking policy, terms, circular or downloadable notice. Check its effective date and whether a later order supersedes it."
    },
    {
      "title": "Review permitted event categories",
      "detail": "Confirm whether the published rules cover meetings, cultural programmes, educational events, public consultations or other intended uses."
    },
    {
      "title": "Compare published charges carefully",
      "detail": "Record only charges explicitly stated by the authority. Separate rent, refundable deposit, utilities, cleaning, equipment and taxes where the order does so."
    },
    {
      "title": "Check application timing and process",
      "detail": "Record published lead times, application format, submission location and whether an in-person verification step is specified."
    },
    {
      "title": "Review accessibility and facility details",
      "detail": "Confirm step-free access, accessible toilets, seating, stage access, lifts, parking and assistance only where the authority publishes them."
    },
    {
      "title": "Ask about unresolved conditions",
      "detail": "Contact the managing office for missing, conflicting, outdated or unclear conditions. Do not infer availability from a directory entry."
    },
    {
      "title": "Keep a dated enquiry record",
      "detail": "Record the office contacted, date, public contact channel and any reference number voluntarily provided by the authority."
    },
    {
      "title": "Reconfirm before making arrangements",
      "detail": "Recheck the official source close to the proposed event date. Rules, rates, schedules and venue status can change."
    },
    {
      "title": "Use only the official booking channel",
      "detail": "If the authority publishes an online or physical application route, follow that route directly. This guide does not reserve or hold a venue."
    },
    {
      "title": "Escalate corrections through public channels",
      "detail": "If a listing is inaccurate, contact the responsible authority or use its published grievance route. Keep personal information out of public reports."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "A venue appears in a district directory but has no booking policy",
      "response": "Treat the venue as discoverable but its booking terms as unverified. Ask the managing authority for the current policy and application route."
    },
    {
      "title": "Two official pages show different charges",
      "response": "Do not choose the lower or newer-looking amount without confirmation. Ask which order is currently effective and retain both source references."
    },
    {
      "title": "A venue is listed but no calendar is published",
      "response": "Do not imply availability. Ask the venue office whether it accepts enquiries and how date availability is confirmed."
    },
    {
      "title": "The auditorium is managed by a public institution",
      "response": "Use the institution's own published rules unless a controlling district or State order is explicitly referenced."
    },
    {
      "title": "Accessibility information is missing",
      "response": "Mark each feature as unknown and ask the venue authority. Absence of information is not proof that a facility is unavailable."
    },
    {
      "title": "A private agent offers to secure a government venue",
      "response": "Do not share credentials or pay an unofficial intermediary. Verify the application and payment route with the managing authority."
    },
    {
      "title": "The booking policy is older than the current financial year",
      "response": "Flag the source for rechecking and ask whether a later fee order or policy amendment applies."
    },
    {
      "title": "The event type is not listed",
      "response": "Ask the authority whether the proposed use is permitted and whether additional conditions apply. Do not assume approval."
    },
    {
      "title": "A venue contact number is disconnected",
      "response": "Use the official district or department directory to locate an alternate office contact and report the stale listing."
    },
    {
      "title": "A booking request has already been submitted",
      "response": "Use the authority's own acknowledgement and follow-up channel. This directory cannot retrieve internal application status."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate the relevant State, district and department websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover government service pages and responsible departments.",
    "District administration website: search its official venue, public facilities, notices, tender or circular sections.",
    "Municipal corporation or municipality website: check property, community hall, auditorium and public booking notices.",
    "State culture, tourism or arts department: verify facilities managed by those departments.",
    "Development authority website: check public convention and community facilities where the authority owns or manages the venue.",
    "Public institution website: use the institution's own current rules for facilities under its management.",
    "Official government order or fee schedule: retain the issuing office, order number, publication date and effective date.",
    "Use CPGRAMS only for matters within the Central Government grievance system's jurisdiction: https://pgportal.gov.in/.",
    "Do not treat aggregator listings, social posts or private event platforms as proof of government policy."
  ],
  "workflow": {
    "heading": "Build an auditorium enquiry brief",
    "description": "Use the interactive venue and rules enquiry builder to organise a location-specific enquiry. It runs locally in this page session; it does not check live availability, submit a booking or reserve a venue.",
    "fields": [
      {
        "name": "district",
        "label": "District / city",
        "type": "text",
        "required": true,
        "placeholder": "Enter district or city"
      },
      {
        "name": "locality",
        "label": "Locality / ward / institution area",
        "type": "text",
        "required": true,
        "placeholder": "Enter locality or ward"
      },
      {
        "name": "venue",
        "label": "Auditorium or facility name",
        "type": "text",
        "required": false,
        "placeholder": "Name as shown in the official directory"
      },
      {
        "name": "authority",
        "label": "Suspected managing authority",
        "type": "select",
        "required": true,
        "options": [
          "District administration",
          "Municipal corporation / municipality",
          "Development authority",
          "Culture / arts department",
          "Public educational institution",
          "Other / not yet confirmed"
        ]
      },
      {
        "name": "eventType",
        "label": "Intended event category",
        "type": "select",
        "required": true,
        "options": [
          "Community meeting",
          "Educational programme",
          "Cultural programme",
          "Public consultation",
          "Training / workshop",
          "Other / not yet confirmed"
        ]
      },
      {
        "name": "proposedDate",
        "label": "Proposed event date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "expectedAudience",
        "label": "Expected audience range",
        "type": "select",
        "required": false,
        "options": [
          "Under 50",
          "50–100",
          "101–250",
          "251–500",
          "Over 500",
          "Not yet known"
        ]
      },
      {
        "name": "policyStatus",
        "label": "Booking policy status",
        "type": "select",
        "required": true,
        "options": [
          "Current official policy located",
          "Only an older policy located",
          "Conflicting official information",
          "No policy found yet"
        ]
      },
      {
        "name": "feeStatus",
        "label": "Published charge information",
        "type": "select",
        "required": true,
        "options": [
          "Current fee order located",
          "Some charges are missing",
          "Conflicting charges found",
          "No official charges located"
        ]
      },
      {
        "name": "accessNeeds",
        "label": "Accessibility details to confirm",
        "type": "textarea",
        "required": false,
        "placeholder": "For example: step-free entrance, accessible toilet, lift, reserved seating"
      },
      {
        "name": "sourceUrl",
        "label": "Official venue or policy URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official government or institution domain"
      },
      {
        "name": "questions",
        "label": "Questions for the managing office",
        "type": "textarea",
        "required": false,
        "placeholder": "List only the points that are unclear or missing"
      }
    ],
    "nextSteps": [
      "Confirm the managing authority from an official government or institution source.",
      "Open the latest booking policy and check its effective date.",
      "Ask the office to confirm event eligibility, date availability and the applicable fee order.",
      "Verify accessibility arrangements directly with the venue.",
      "Use only the application and payment channels published by the managing authority.",
      "Retain the official acknowledgement and recheck conditions before the event."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Venue identity",
      "requiredEvidence": [
        "Official venue name",
        "Full public address",
        "District and local body",
        "Managing authority",
        "Official venue page"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated"
      ]
    },
    {
      "recordType": "Booking policy",
      "requiredEvidence": [
        "Policy or order title",
        "Issuing authority",
        "Order or circular number",
        "Publication date",
        "Effective date",
        "Supersession note"
      ],
      "statusOptions": [
        "Current policy confirmed",
        "Possible later amendment",
        "Conflicting orders",
        "Not located"
      ]
    },
    {
      "recordType": "Permitted event use",
      "requiredEvidence": [
        "Published event categories",
        "Restrictions or exclusions",
        "Approval conditions",
        "Noise or timing conditions"
      ],
      "statusOptions": [
        "Explicitly published",
        "Partially described",
        "Requires office confirmation"
      ]
    },
    {
      "recordType": "Published charges",
      "requiredEvidence": [
        "Venue rent",
        "Refundable deposit",
        "Equipment or utility charges",
        "Cleaning charges",
        "Tax treatment",
        "Effective date"
      ],
      "statusOptions": [
        "All relevant charges sourced",
        "Partial fee schedule",
        "No fee schedule located"
      ]
    },
    {
      "recordType": "Application route",
      "requiredEvidence": [
        "Application form or portal",
        "Submission office",
        "Published lead time",
        "Required supporting documents",
        "Official acknowledgement process"
      ],
      "statusOptions": [
        "Official route located",
        "Route needs confirmation",
        "No route located"
      ]
    },
    {
      "recordType": "Accessibility profile",
      "requiredEvidence": [
        "Step-free entrance",
        "Accessible toilet",
        "Lift where relevant",
        "Accessible seating",
        "Parking and drop-off",
        "Assistance contact"
      ],
      "statusOptions": [
        "Individually verified",
        "Partially published",
        "Unknown"
      ]
    },
    {
      "recordType": "Facility profile",
      "requiredEvidence": [
        "Seating capacity as published",
        "Stage and green room details",
        "Audio visual facilities",
        "Power and water arrangements",
        "Public transport information"
      ],
      "statusOptions": [
        "Official details available",
        "Partial details",
        "Unknown"
      ]
    },
    {
      "recordType": "Contact profile",
      "requiredEvidence": [
        "Office name",
        "Public phone or email",
        "Official contact page",
        "Office hours if published",
        "Last checked date"
      ],
      "statusOptions": [
        "Current official contact",
        "Needs recheck",
        "Unavailable"
      ]
    },
    {
      "recordType": "Notice history",
      "requiredEvidence": [
        "Notice title",
        "Source URL",
        "Publication date",
        "Effective period",
        "Correction or cancellation notice"
      ],
      "statusOptions": [
        "Current notice",
        "Superseded",
        "Correction pending"
      ]
    },
    {
      "recordType": "Verification log",
      "requiredEvidence": [
        "Verifier role",
        "Verification date",
        "Source owner",
        "Conflicting information note",
        "Next review date"
      ],
      "statusOptions": [
        "Reviewed",
        "Review due",
        "Needs correction"
      ]
    }
  ],
  "decisionPaths": [
    {
      "question": "Is the venue managed by a public authority?",
      "ifYes": "Continue with the authority's official venue and policy records.",
      "ifNo": "Do not present it as a government auditorium; verify whether the public directory has misclassified it.",
      "ifUnknown": "Mark the managing authority as unconfirmed and request clarification."
    },
    {
      "question": "Is there a current official booking policy?",
      "ifYes": "Capture the issuing authority, publication date and effective date.",
      "ifNo": "Do not infer booking rules; ask the office for the current policy.",
      "ifUnknown": "Flag the record as requiring confirmation."
    },
    {
      "question": "Are charges explicitly published?",
      "ifYes": "Record only the listed charge components and their effective date.",
      "ifNo": "Do not estimate fees or reuse charges from another venue.",
      "ifUnknown": "Mark charges as unknown and ask the managing office."
    },
    {
      "question": "Does the policy mention the proposed event type?",
      "ifYes": "Summarise the relevant published condition and link to the policy.",
      "ifNo": "Ask whether the proposed use is allowed; do not imply approval.",
      "ifUnknown": "Request written clarification from the authority."
    },
    {
      "question": "Are accessibility details confirmed?",
      "ifYes": "List only the features individually supported by a source.",
      "ifNo": "Do not mark the venue inaccessible without evidence.",
      "ifUnknown": "Keep each unverified feature visibly marked as unknown."
    }
  ],
  "faq": [
    {
      "question": "Does this directory show live auditorium availability?",
      "answer": "No. It helps organise official venue and rule information. Availability must be confirmed with the managing authority."
    },
    {
      "question": "Can I book an auditorium through this guide?",
      "answer": "No. The guide does not submit applications, take payments, reserve dates or issue permissions."
    },
    {
      "question": "Can I rely on a fee shown in an old notice?",
      "answer": "No. Check the effective date and ask the issuing authority whether a later order applies."
    },
    {
      "question": "What if two government pages disagree?",
      "answer": "Mark the record as conflicting and request clarification from the office responsible for the venue."
    },
    {
      "question": "Should I share identity documents in the enquiry builder?",
      "answer": "No. Do not enter identity numbers, passwords, OTPs, bank details or copies of sensitive documents here."
    },
    {
      "question": "Are accessibility features guaranteed?",
      "answer": "No. Each feature should be confirmed from a current official source or directly with the venue."
    },
    {
      "question": "Can a private listing establish government booking rules?",
      "answer": "No. Private listings may help discovery but are not evidence of official rules or charges."
    },
    {
      "question": "How should an outdated contact be corrected?",
      "answer": "Use the official district or department contact route and retain the correction reference if one is provided."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority ownership",
      "test": "A government or public institution source identifies the body managing the venue.",
      "failureLabel": "Managing authority not confirmed"
    },
    {
      "rule": "Policy freshness",
      "test": "The policy page or order includes a publication or effective date and no later superseding notice is known.",
      "failureLabel": "Policy freshness requires review"
    },
    {
      "rule": "Fee provenance",
      "test": "Each displayed charge is traceable to an official fee schedule or written authority notice.",
      "failureLabel": "Charge not supported by an official source"
    },
    {
      "rule": "Availability wording",
      "test": "The directory does not use available, vacant or confirmed unless the authority explicitly provides that status.",
      "failureLabel": "Availability must be confirmed directly"
    },
    {
      "rule": "Accessibility evidence",
      "test": "Each accessibility attribute has its own source or direct confirmation date.",
      "failureLabel": "Accessibility detail unknown"
    },
    {
      "rule": "Contact quality",
      "test": "Public contact details match an official authority page and have a last-checked date.",
      "failureLabel": "Contact detail may be outdated"
    },
    {
      "rule": "Correction handling",
      "test": "Conflicting, missing and superseded information is visible rather than silently overwritten.",
      "failureLabel": "Record needs clarification"
    },
    {
      "rule": "Privacy",
      "test": "No booking credentials, payment details or unnecessary personal identifiers are collected.",
      "failureLabel": "Remove unnecessary personal information"
    }
  ]
};
