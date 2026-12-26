export default {
  "id": "municipal-road-marking-pedestrian-crossing-repainting-request",
  "title": "Public Municipal Road Marking and Pedestrian Crossing Repainting Request",
  "summary": "Help residents identify the road-owning authority and prepare a factual maintenance enquiry about faded road markings or pedestrian crossings.",
  "focus": "Help residents identify the road-owning authority and prepare a factual maintenance enquiry about faded road markings or pedestrian crossings.",
  "jurisdictionNote": "Programme implementation and road ownership vary by district and public agency. This guide does not guarantee service outcomes, determine legal road ownership or provide live safety status.",
  "steps": [
    {
      "title": "Select the public jurisdiction",
      "detail": "Choose the State, district, municipality, ward or public road area."
    },
    {
      "title": "Identify the road or programme authority",
      "detail": "Confirm the responsible public body from an official directory or road ownership record."
    },
    {
      "title": "Locate the official notice or asset directory",
      "detail": "Use an authority-controlled programme notice, asset register or maintenance page."
    },
    {
      "title": "Capture source and date information",
      "detail": "Record the issuing office, notice title, publication date and effective period."
    },
    {
      "title": "Confirm geographic and service scope",
      "detail": "Check that the notice or asset record applies to the selected locality."
    },
    {
      "title": "Review revisions and current instructions",
      "detail": "Look for revised schedules, transfers, closures or later maintenance notices."
    },
    {
      "title": "Prepare a focused enquiry interactively",
      "detail": "Use the enquiry builder to organise only non-sensitive details and the source trail."
    },
    {
      "title": "Use the official public contact route",
      "detail": "Use the authority's published reporting or enquiry channel."
    },
    {
      "title": "Keep unverified observations separate",
      "detail": "Label personal observations separately from official findings or confirmed records."
    },
    {
      "title": "Reconfirm before acting",
      "detail": "Recheck current ownership and contact information before submitting a report."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official notice or road owner is identified",
      "response": "Mark the record as unknown and ask the district or relevant department to identify the responsible authority."
    },
    {
      "title": "Two agencies appear to claim responsibility",
      "response": "Do not decide ownership from map proximity; request confirmation from the agencies or district office."
    },
    {
      "title": "A schedule or maintenance notice has expired",
      "response": "Mark it historical and seek the latest official notice."
    },
    {
      "title": "A private source claims a confirmed programme date",
      "response": "Treat the date as unverified until confirmed by the implementing authority."
    },
    {
      "title": "A road is managed by a different agency",
      "response": "Use the road owner's official maintenance channel rather than assuming municipal responsibility."
    },
    {
      "title": "A visible condition may create an immediate hazard",
      "response": "Keep a safe distance and use the locally designated urgent road-safety channel where needed."
    },
    {
      "title": "A public contact is outdated",
      "response": "Check the official department directory for an alternate public contact and report the stale entry."
    },
    {
      "title": "Community observations conflict with official records",
      "response": "Keep observations labelled as community reports and do not present them as official findings."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and district websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and departments.",
    "District administration website: identify local implementing agencies and public contact routes.",
    "Municipal corporation or municipality: check local programme notices and municipal road maintenance records.",
    "State animal husbandry or urban development department: verify programme authority and published scope.",
    "Road-owning agency: check road asset registers, maintenance notices and complaint channels.",
    "Use CPGRAMS only for matters within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not treat social posts or community reports as official programme or road ownership records."
  ],
  "workflow": {
    "heading": "Build an interactive public authority enquiry",
    "description": "This session-only builder organises the locality, official source and unresolved maintenance or programme question. It does not submit a report or confirm a service outcome.",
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
        "label": "Road or public landmark",
        "type": "text",
        "required": false,
        "placeholder": "Use public landmark or official programme name"
      },
      {
        "name": "authority",
        "label": "Road ownership status",
        "type": "text",
        "required": false,
        "placeholder": "Confirm from an official source"
      },
      {
        "name": "status",
        "label": "Visible marking condition",
        "type": "select",
        "required": true,
        "options": [
          "Municipal road confirmed",
          "State road authority may own it",
          "National highway authority may own it",
          "Institution or development authority road",
          "Ownership unclear"
        ]
      },
      {
        "name": "date",
        "label": "Observation date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "sourceUrl",
        "label": "Official road authority URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority domain"
      },
      {
        "name": "issue",
        "label": "Safety or maintenance issue",
        "type": "select",
        "required": true,
        "options": [
          "Identify road-owning authority",
          "Report faded crossing",
          "Report missing road marking",
          "Clarify maintenance responsibility",
          "Find urgent road-safety channel"
        ]
      },
      {
        "name": "question",
        "label": "Question for road authority",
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
      "Confirm the implementing or road-owning authority using an official source.",
      "Locate the latest notice, asset record or maintenance process.",
      "Check publication dates, geographic scope and later revisions.",
      "Separate direct observations from official findings.",
      "Use the authority's published public reporting route.",
      "Retain the acknowledgement and recheck time-sensitive details."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Road segment and public landmark",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Road-owning authority",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Marking or crossing type",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Observed condition",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Official maintenance request route",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Urgent road-safety guidance",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Acknowledgement and follow-up",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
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
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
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
      "question": "Is the responsible agency confirmed?",
      "ifYes": "Use its official notice and public contact.",
      "ifNo": "Check district and department directories.",
      "ifUnknown": "Mark responsibility as unconfirmed."
    },
    {
      "question": "Is the source current?",
      "ifYes": "Record publication and effective dates.",
      "ifNo": "Find a revised or replacement notice.",
      "ifUnknown": "Ask the issuing office."
    },
    {
      "question": "Does it cover this locality or road?",
      "ifYes": "Use only the stated geographic scope.",
      "ifNo": "Do not extrapolate to nearby areas.",
      "ifUnknown": "Request clarification."
    },
    {
      "question": "Is this an official finding or an observation?",
      "ifYes": "Label it according to the source.",
      "ifNo": "Keep it as a community observation.",
      "ifUnknown": "Do not present it as official."
    },
    {
      "question": "Is there an immediate safety concern?",
      "ifYes": "Use the local urgent safety channel.",
      "ifNo": "Use the standard public enquiry route.",
      "ifUnknown": "Seek local safety guidance before approaching."
    }
  ],
  "faq": [
    {
      "question": "Does this guide show live programme or road status?",
      "answer": "No. It helps organise official information; current status must be confirmed with the responsible authority."
    },
    {
      "question": "Can a municipal authority be assumed from location?",
      "answer": "No. Road and programme responsibilities can belong to different public agencies."
    },
    {
      "question": "What if a notice is old?",
      "answer": "Mark it historical until a current notice is confirmed."
    },
    {
      "question": "Can a community observation be presented as an official finding?",
      "answer": "No. Clearly separate community observations from authority-published records."
    },
    {
      "question": "How should urgent hazards be handled?",
      "answer": "Use the locally designated urgent safety channel and do not approach unsafe areas."
    },
    {
      "question": "Does the enquiry builder submit a complaint?",
      "answer": "No. The builder runs locally and does not submit a complaint or application."
    },
    {
      "question": "Should personal information be entered?",
      "answer": "No. Avoid identity numbers, passwords, OTPs, bank details and unnecessary personal information."
    },
    {
      "question": "How can an outdated contact be corrected?",
      "answer": "Use the authority's published contact or grievance route and retain any acknowledgement."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "A government source identifies the implementing or road-owning agency.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Geographic scope",
      "test": "The source covers the selected locality or road.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revision",
      "test": "Later schedules, transfers and corrections are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Observation labels",
      "test": "Community observations are separate from official findings.",
      "failureLabel": "Evidence type unclear"
    },
    {
      "rule": "Safety",
      "test": "Urgent hazards are directed to local urgent channels.",
      "failureLabel": "Urgent route missing"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive details are used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Correction",
      "test": "Outdated and conflicting records remain flagged.",
      "failureLabel": "Clarification required"
    }
  ]
};
