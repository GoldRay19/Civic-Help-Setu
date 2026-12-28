export default {
  "id": "6985",
  "title": "[NSOC26][level2][feature] Traffic E-Challan Dispute Preparation Assistant",
  "summary": "Help vehicle owners prepare a dispute enquiry by checking the official eChallan record, identifying the issuing authority and organising evidence before using the prescribed grievance or court route.",
  "focus": "This guide does not decide whether a challan is valid, cancel a penalty, identify a driver or file a court case. Jurisdiction and dispute channels depend on the issuing traffic authority and challan stage.",
  "jurisdictionNote": "Confirm the issuing State/UT traffic police or transport authority, the official eChallan record and whether the matter is payable, under review or referred to a court/virtual court. Do not miss a published deadline.",
  "steps": [
    {
      "title": "Open the official record securely",
      "detail": "Locate the challan only through the official eChallan or issuing State/UT traffic police portal. Do not enter a vehicle registration number, challan number or identity details into this preparation guide."
    },
    {
      "title": "Read the exact status or allegation",
      "detail": "Review the challan record and note the issuing authority, alleged violation, date, location and status. If a field is incorrect, preserve the original record and do not alter evidence."
    },
    {
      "title": "Identify the competent authority and route",
      "detail": "Check the official portal's current dispute, grievance, payment and virtual-court instructions. The correct route may depend on whether the challan has been forwarded or adjudicated."
    },
    {
      "title": "Preserve the relevant evidence",
      "detail": "Collect relevant evidence privately, such as the notice, payment receipt, timestamped photographs or other records requested by the authority. Avoid publishing faces, number plates or personal data."
    },
    {
      "title": "Prepare a factual enquiry",
      "detail": "Prepare a concise factual explanation and identify the exact correction or review requested. Submit it only through the official portal, traffic authority or court channel specified for the case."
    },
    {
      "title": "Retain acknowledgement and follow up",
      "detail": "Retain the acknowledgement and monitor the official status. If the matter is in court, follow the court's instructions and seek qualified legal assistance where needed."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Issuing traffic authority and jurisdiction identified",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-2",
      "label": "Official challan record reviewed securely",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-3",
      "label": "Alleged violation, date, location and status noted",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-4",
      "label": "Current dispute/grievance/virtual-court route confirmed",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-5",
      "label": "Relevant evidence preserved privately and unaltered",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-6",
      "label": "Requested correction or review stated factually",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-7",
      "label": "Submission acknowledgement retained privately",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    },
    {
      "id": "check-8",
      "label": "Court referral or deadline checked where applicable",
      "detail": "Use the official portal or authority; do not place personal identifiers, vehicle details or evidence files in public notes."
    }
  ],
  "scenarios": [
    {
      "title": "Vehicle or violation details appear incorrect",
      "response": "Preserve the official record and supporting evidence, then use the issuing authority's official dispute route. Do not assume the challan is automatically cancelled."
    },
    {
      "title": "Payment was already made",
      "response": "Retain the official receipt and check whether the challan status has updated. Raise a reference-based enquiry through the issuing portal if the records differ."
    },
    {
      "title": "Challan is listed in virtual court",
      "response": "Follow the court/virtual-court instructions for the case. Do not rely on an ordinary traffic portal complaint to replace a court process."
    }
  ],
  "sourceHints": [
    "Parivahan eChallan: https://echallan.parivahan.gov.in/ — official challan search and payment service; use its current dispute/help instructions.",
    "Parivahan: https://parivahan.gov.in/ — official transport services and State/UT links.",
    "eCourts / Virtual Courts: https://vcourts.gov.in/ — use only if the challan is referred to the relevant court service; confirm the competent court and current process."
  ],
  "workflow": {
    "heading": "Prepare a status enquiry or dispute",
    "description": "This guide does not query Passport Seva or eChallan records, file a dispute, cancel a challan or alter a police report. Use official secure services directly. Do not enter passport file numbers, vehicle numbers, challan numbers, OTPs, passwords or personal addresses here.",
    "fields": [
      {
        "name": "state",
        "label": "Issuing State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "authority",
        "label": "Issuing traffic authority",
        "type": "text",
        "required": true,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "status",
        "label": "Official challan status",
        "type": "select",
        "required": true,
        "options": [
          "Issued / unpaid",
          "Paid",
          "Under dispute",
          "Forwarded to court",
          "Disposed",
          "Unknown"
        ],
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "violation",
        "label": "Alleged violation category",
        "type": "text",
        "required": false,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "issueType",
        "label": "Dispute reason",
        "type": "select",
        "required": true,
        "options": [
          "Incorrect vehicle details",
          "Incorrect violation",
          "Wrong date/location",
          "Payment not reflected",
          "Evidence/notice issue",
          "Other"
        ],
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "evidence",
        "label": "Evidence available (describe only; do not upload)",
        "type": "text",
        "required": false,
        "placeholder": "Describe only non-sensitive preparation details"
      },
      {
        "name": "submissionDate",
        "label": "Official dispute submission date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Verify the exact status on the official portal and record the date checked.",
      "Identify the issuing authority and any court referral before selecting a follow-up route.",
      "Preserve original evidence and submit only through the channel prescribed by the authority.",
      "Keep acknowledgements and identifiers private; follow the published review or court process."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use Passport Seva/MEA or Parivahan/issuing traffic authority/court sources. Record jurisdiction, exact URL, publication/effective date and last-verified date; do not claim live status access.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect passport file numbers, vehicle/challan identifiers, personal addresses, OTPs, passwords or evidence files."
  }
};
