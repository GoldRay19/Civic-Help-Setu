export default {
  "id": "6989",
  "title": "[NSOC26][level2][feature] Income Certificate Renewal and Validity Reminder",
  "summary": "Help residents check the validity wording on an income certificate, identify the authority that issued it and prepare a renewal enquiry before using it for a new scheme or admission cycle.",
  "focus": "Validity periods and acceptable issue dates vary by State/UT, issuing authority and receiving scheme/institution. The guide does not calculate a universal expiry date or send reminders.",
  "jurisdictionNote": "Use the exact certificate, issuing State/UT and receiving scheme's current notice. An income certificate may be accepted for one purpose or period but not another; confirm directly before submission.",
  "steps": [
    {
      "title": "Identify the certificate and jurisdiction",
      "detail": "Locate the income certificate and identify the State/UT, district, issuing authority, certificate number and issue date. Keep the document and number private."
    },
    {
      "title": "Read the actual validity terms",
      "detail": "Read the certificate's printed validity wording and any applicable official notification. Do not assume all income certificates remain valid for the same number of months."
    },
    {
      "title": "Check the receiving authority's notice",
      "detail": "Check the current notice of the receiving scholarship, admission, pension or other scheme to see which issue date, financial year or validity period it accepts."
    },
    {
      "title": "Locate the official renewal channel",
      "detail": "If renewal is needed, open the issuing State/UT's official e-District or revenue service and confirm the current application channel, documents, fee and verification process."
    },
    {
      "title": "Prepare and submit securely",
      "detail": "Prepare only the documents listed by the authority. Submit through the official portal or office and retain the dated acknowledgement privately."
    },
    {
      "title": "Confirm acceptance and retain evidence",
      "detail": "Before using the renewed certificate, verify its details and confirm acceptance with the receiving scheme or institution. Set a personal calendar reminder outside this guide if a future renewal is required."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Certificate issuer, State/UT and issue date identified",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-2",
      "label": "Printed validity wording checked",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-3",
      "label": "Receiving scheme's current certificate-age rule reviewed",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-4",
      "label": "Need for fresh certificate confirmed with receiving authority",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-5",
      "label": "Current official renewal process and document list obtained",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-6",
      "label": "Application submitted through official channel if required",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement retained privately",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-8",
      "label": "New certificate accepted for intended purpose confirmed",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    }
  ],
  "scenarios": [
    {
      "title": "Certificate has no clear expiry date",
      "response": "Ask the issuing authority and receiving scheme what issue-date or financial-year rule applies. Do not invent an expiry date."
    },
    {
      "title": "Receiving scheme rejects an otherwise current certificate",
      "response": "Request the exact current notice clause and confirm whether a scheme-specific format or newer issue date is required."
    },
    {
      "title": "Renewal portal is unavailable",
      "response": "Use the issuing authority's published alternative service channel and record the date of the failed attempt; avoid unofficial agents."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discover the relevant State/UT income certificate service.",
    "State/UT Revenue Department or e-District portal — primary source for renewal, validity and accepted document requirements.",
    "The receiving scholarship/admission/scheme authority's current notice is the primary source for how recent the certificate must be."
  ],
  "workflow": {
    "heading": "Prepare a certificate validity or renewal plan",
    "description": "This guide does not issue a certificate, calculate legal validity, store a reminder or determine eligibility. Confirm all requirements with the issuing and receiving authorities. Do not enter full certificate numbers, Aadhaar, income records or passwords.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "district",
        "label": "District",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "issuer",
        "label": "Certificate issuing authority",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "issueDate",
        "label": "Certificate issue date",
        "type": "date",
        "required": true
      },
      {
        "name": "validityText",
        "label": "Validity wording printed on certificate",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "purpose",
        "label": "Intended receiving scheme / institution",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "requiredIssueDate",
        "label": "Latest issue date accepted by receiving authority (if published)",
        "type": "date",
        "required": false
      },
      {
        "name": "reminderDate",
        "label": "Personal reminder date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Check the certificate itself and the current notice for the intended use.",
      "Confirm the competent State/UT issuing authority and current renewal channel.",
      "Use only the official portal or office for submission and keep the acknowledgement private.",
      "Set any future reminder in your own calendar; this guide does not send notifications."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary State/UT revenue and receiving-scheme notices. Record exact URL, jurisdiction, publication/effective date and last-verified date; do not infer expiry periods or validity.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect certificate identifiers, income documents, Aadhaar, passwords or other sensitive personal records."
  }
};
