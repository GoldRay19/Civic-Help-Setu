export default {
  "id": "district-handicraft-exhibition-notice-stall-enquiry",
  "title": "Public District Handicraft Exhibition Notice and Stall Enquiry Guide",
  "summary": "Discover official exhibition notices, published participation rules, event dates and stall enquiry channels without implying a stall is available or guaranteed.",
  "focus": "Discover official exhibition notices, published participation rules, event dates and stall enquiry channels without implying a stall is available or guaranteed.",
  "jurisdictionNote": "The competent authority, geographic scope, publication process and applicable conditions can vary by State/UT and local body. This guide does not make legal determinations or guarantee official decisions.",
  "steps": [
    {
      "title": "Select the jurisdiction",
      "detail": "Choose the State, district, municipality or institution area relevant to the record."
    },
    {
      "title": "Identify the responsible authority",
      "detail": "Confirm which public body owns, manages, publishes or administers the service. Do not infer responsibility from proximity."
    },
    {
      "title": "Locate the primary official record",
      "detail": "Find the current notice, map, schedule, order, policy or directory entry on an authority-controlled source."
    },
    {
      "title": "Capture publication details",
      "detail": "Record the issuing office, title, publication date, effective period and any reference number shown publicly."
    },
    {
      "title": "Check the scope of the record",
      "detail": "Confirm that the record covers the relevant locality, facility, event, service or category."
    },
    {
      "title": "Review eligibility and conditions",
      "detail": "Use only conditions explicitly published by the authority. Mark absent or ambiguous details for confirmation."
    },
    {
      "title": "Check dates and amendments",
      "detail": "Look for revised, postponed, cancelled, superseded or corrected notices before relying on an earlier record."
    },
    {
      "title": "Prepare a focused enquiry",
      "detail": "Use the interactive builder to organise the location, record and unresolved question without entering sensitive identifiers."
    },
    {
      "title": "Contact the official office",
      "detail": "Use a public contact channel published by the responsible authority and ask for clarification where evidence is incomplete."
    },
    {
      "title": "Retain the response and recheck",
      "detail": "Record the date and any public acknowledgement. Reconfirm time-sensitive details before acting."
    }
  ],
  "checklist": [],
  "scenarios": [
    {
      "title": "No official record is found",
      "response": "Keep the entry marked not located. Ask the relevant authority where its current public notice or register is published."
    },
    {
      "title": "Two authority pages disagree",
      "response": "Preserve both references and request clarification from the office responsible for the underlying record."
    },
    {
      "title": "A notice has passed its stated period",
      "response": "Mark it expired or historical. Do not present it as current without a later confirmation."
    },
    {
      "title": "The managing office is unclear",
      "response": "Use the official district or department directory to identify the competent office before making an enquiry."
    },
    {
      "title": "A third-party listing contains extra details",
      "response": "Treat those details as unverified until confirmed by an authority-controlled source."
    },
    {
      "title": "A public contact is outdated",
      "response": "Locate an alternate contact on the authority website and submit a correction through its published channel."
    },
    {
      "title": "The user has a location-specific question",
      "response": "Collect only a broad locality or public landmark; do not request a home address or personal identity number."
    },
    {
      "title": "A decision or permission is required",
      "response": "Explain that the guide only prepares an enquiry. The responsible authority alone determines permissions, eligibility and outcomes."
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and department websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and responsible departments.",
    "District administration website: locate the official directory, notices, circulars and public contact pages.",
    "Relevant municipal or district authority: verify the public register, map, schedule, venue or service record.",
    "The department or institution named on the primary notice: verify amendments and the current enquiry route.",
    "Use CPGRAMS only where the matter falls within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not treat search snippets, social media posts or private aggregators as proof of current government policy.",
    "Record source publication and last-verified dates; mark missing, conflicting and stale details explicitly."
  ],
  "workflow": {
    "heading": "Create an interactive enquiry brief",
    "description": "This session-only builder helps organise a location-specific question and its official source trail. It does not submit an application, reserve a service or confirm an authority decision.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district",
        "type": "text",
        "required": true,
        "placeholder": "Enter the relevant public jurisdiction"
      },
      {
        "name": "locality",
        "label": "Exhibition or event name",
        "type": "text",
        "required": true,
        "placeholder": "Enter district, ward or locality"
      },
      {
        "name": "recordName",
        "label": "Craft category",
        "type": "text",
        "required": false,
        "placeholder": "Use the name shown in the official record"
      },
      {
        "name": "category",
        "label": "Artisan group or individual enquiry",
        "type": "select",
        "required": true,
        "options": [
          "Official record located",
          "Older record only",
          "Conflicting records",
          "No record found",
          "Not yet checked"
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
        "name": "issueType",
        "label": "Proposed participation period",
        "type": "select",
        "required": true,
        "options": [
          "Need current information",
          "Need boundary or scope clarification",
          "Need eligibility or conditions",
          "Need date or amendment confirmation",
          "Need official contact",
          "Report a possible correction"
        ]
      },
      {
        "name": "sourceUrl",
        "label": "Official notice URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority website"
      },
      {
        "name": "authority",
        "label": "Issuing authority",
        "type": "text",
        "required": false,
        "placeholder": "Confirm from the official directory"
      },
      {
        "name": "question",
        "label": "Missing information to confirm",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the missing or conflicting public information"
      },
      {
        "name": "lastVerified",
        "label": "Date last checked",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm the responsible authority from an official directory.",
      "Locate the latest primary notice, order, map or schedule.",
      "Check the geographic and subject scope of the record.",
      "Compare publication, effective and amendment dates.",
      "Ask the authority to clarify missing or conflicting information.",
      "Use only the official channel for any application, booking or complaint.",
      "Retain the acknowledgement and recheck time-sensitive information."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Authority and jurisdiction",
      "requiredEvidence": [
        "Authority's official name",
        "Jurisdiction covered",
        "Public office or unit",
        "Official directory URL"
      ],
      "status": "Managing authority confirmed"
    },
    {
      "recordType": "Primary notice or plan",
      "requiredEvidence": [
        "Record title",
        "Issuing office",
        "Publication date",
        "Official URL"
      ],
      "status": "Primary source located"
    },
    {
      "recordType": "Scope and applicability",
      "requiredEvidence": [
        "Locality or facility covered",
        "Relevant category",
        "Published exclusions",
        "Effective period"
      ],
      "status": "Scope confirmed"
    },
    {
      "recordType": "Dates and amendments",
      "requiredEvidence": [
        "Start date",
        "End date",
        "Revision notice",
        "Cancellation or postponement status"
      ],
      "status": "Currentness reviewed"
    },
    {
      "recordType": "Eligibility and conditions",
      "requiredEvidence": [
        "Published eligibility",
        "Required steps",
        "Restrictions",
        "Clarification contact"
      ],
      "status": "Conditions sourced"
    },
    {
      "recordType": "Fees or charges",
      "requiredEvidence": [
        "Published amount",
        "Charge description",
        "Effective date",
        "Official fee order"
      ],
      "status": "Fee evidence reviewed"
    },
    {
      "recordType": "Public contact route",
      "requiredEvidence": [
        "Office name",
        "Public email or phone",
        "Official contact page",
        "Last checked date"
      ],
      "status": "Contact verified"
    },
    {
      "recordType": "Correction history",
      "requiredEvidence": [
        "Reported issue",
        "Authority response",
        "Correction date",
        "Superseding record"
      ],
      "status": "Correction tracked"
    }
  ],
  "decisionPaths": [
    {
      "question": "Is the responsible authority identified?",
      "ifYes": "Continue using that authority's official records.",
      "ifNo": "Mark the authority as unconfirmed and consult the district directory.",
      "ifUnknown": "Do not infer ownership from proximity."
    },
    {
      "question": "Is the primary source current?",
      "ifYes": "Record its publication and effective dates.",
      "ifNo": "Search for an amendment or replacement notice.",
      "ifUnknown": "Mark freshness as unknown and ask the issuing office."
    },
    {
      "question": "Does the record cover the requested locality?",
      "ifYes": "Capture the stated boundary or scope.",
      "ifNo": "Do not extrapolate to nearby areas.",
      "ifUnknown": "Request a location-specific clarification."
    },
    {
      "question": "Are key conditions explicitly published?",
      "ifYes": "Summarise only the stated conditions.",
      "ifNo": "Leave them unconfirmed and ask the authority.",
      "ifUnknown": "Do not fill gaps with assumptions."
    },
    {
      "question": "Is the next step an official submission?",
      "ifYes": "Direct the user to the authority's own channel.",
      "ifNo": "Keep the tool limited to information preparation.",
      "ifUnknown": "Confirm the process before advising action."
    }
  ],
  "faq": [
    {
      "question": "Does this guide contain live government data?",
      "answer": "No. It helps users locate and assess public authority records. Each current detail must be checked against the linked official source."
    },
    {
      "question": "Does a directory entry guarantee eligibility or availability?",
      "answer": "No. A listing is not a confirmation of eligibility, vacancy, permission, appointment or service delivery."
    },
    {
      "question": "What if a source has no publication date?",
      "answer": "Mark its freshness as unknown and ask the issuing office whether it remains current."
    },
    {
      "question": "Can a private website be treated as an official notice?",
      "answer": "No. Use private sources only as discovery clues, then verify details with the responsible public authority."
    },
    {
      "question": "What should be done when records conflict?",
      "answer": "Keep the conflict visible and request clarification from the authority that issued or maintains the record."
    },
    {
      "question": "Should identity documents or credentials be entered here?",
      "answer": "No. Do not enter passwords, OTPs, bank details, identity numbers or unnecessary personal records."
    },
    {
      "question": "Can this guide submit an application or complaint?",
      "answer": "No. It prepares information locally; users must use the authority's own published channel."
    },
    {
      "question": "How are corrections handled?",
      "answer": "Use the official contact or grievance route and retain any acknowledgement supplied by the authority."
    }
  ],
  "verificationRules": [
    {
      "rule": "Source ownership",
      "test": "The URL belongs to the issuing public authority or institution.",
      "failureLabel": "Source is not verified"
    },
    {
      "rule": "Publication date",
      "test": "The record date and effective period are captured where available.",
      "failureLabel": "Date not confirmed"
    },
    {
      "rule": "Jurisdiction",
      "test": "The record explicitly covers the relevant district, ward or facility.",
      "failureLabel": "Geographic scope unknown"
    },
    {
      "rule": "Amendments",
      "test": "Later correction, cancellation or supersession notices are checked.",
      "failureLabel": "Currentness requires review"
    },
    {
      "rule": "Claims",
      "test": "No eligibility, availability, boundary or outcome is inferred beyond the source.",
      "failureLabel": "Claim exceeds published evidence"
    },
    {
      "rule": "Contact",
      "test": "Public contact details match an authority-controlled page.",
      "failureLabel": "Contact may be outdated"
    },
    {
      "rule": "Privacy",
      "test": "Only minimal non-sensitive details are used in the enquiry.",
      "failureLabel": "Remove personal identifiers"
    },
    {
      "rule": "Correction",
      "test": "Conflicting and missing information remains visibly labelled.",
      "failureLabel": "Clarification is needed"
    }
  ]
};
