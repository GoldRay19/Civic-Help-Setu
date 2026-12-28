export default {
  "id": "7001",
  "title": "[NSOC26][level2][feature] Scholarship Renewal Deadline and Application Status Guide",
  "summary": "Help students distinguish a renewal deadline, institution verification, department approval and payment status, then prepare a safe follow-up using the exact scheme and academic year.",
  "focus": "The existing scholarship renewal page provides a broad checklist; this issue-linked catalogue guide adds a renewal-specific status triage and follow-up record. Deadlines and status meanings are scheme/year-specific and are never inferred.",
  "jurisdictionNote": "Renewal eligibility, academic progression, document rules, correction windows and deadlines vary by scholarship, academic year, State/UT, institution and administering authority. Check the current official notification; never reuse last year's deadline.",
  "steps": [
    {
      "title": "Identify the responsible authority",
      "detail": "Identify the scholarship name, scheme authority, academic year, renewal category and institution. Confirm that the current cycle is open for renewal rather than fresh applications."
    },
    {
      "title": "Obtain the current official instructions",
      "detail": "Open the official scheme portal and current-year notice. Record the published opening/closing date and any extension/correction notice; leave dates unknown if no current notice is found."
    },
    {
      "title": "Prepare the required information",
      "detail": "Read the portal's exact application status and distinguish student submission, institution verification, department approval, payment processing and bank credit. Do not interpret one stage as another."
    },
    {
      "title": "Submit only through the official channel",
      "detail": "If a document is marked missing or rejected, ask the institution nodal officer for the exact field/document, accepted format and whether an official correction window is open."
    },
    {
      "title": "Check progress and resolve gaps",
      "detail": "Use the scheme portal's published helpdesk or grievance route for unresolved status. Provide only the requested application reference through a secure official channel; never share OTPs or bank credentials."
    },
    {
      "title": "Retain evidence and follow up",
      "detail": "Keep acknowledgement, dated status screenshots and written responses privately. Recheck the official portal and note the date of each follow-up."
    }
  ],
  "checklist": [
    {
      "id": "item-1",
      "label": "Scholarship, authority and academic year identified",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-2",
      "label": "Current renewal notice and deadline checked",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-3",
      "label": "Any official extension/correction notice reviewed",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-4",
      "label": "Exact dashboard status and date recorded privately",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-5",
      "label": "Institution verification status distinguished from department approval",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-6",
      "label": "Missing-document reason confirmed with nodal officer",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-7",
      "label": "Official grievance/helpdesk reference retained privately",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    },
    {
      "id": "item-8",
      "label": "Payment status checked separately from renewal approval",
      "detail": "Confirm from the current official notice or responsible office; keep personal records private."
    }
  ],
  "scenarios": [
    {
      "title": "Renewal deadline is not displayed",
      "response": "Do not assume the previous year's dates apply. Check the current official notice and contact the scheme's published helpdesk or institution nodal officer."
    },
    {
      "title": "Portal says pending at institution",
      "response": "Ask the institution nodal officer to confirm whether verification is pending and what action, if any, is required. The guide cannot see the portal status."
    },
    {
      "title": "Application is approved but payment is not received",
      "response": "Treat approval and payment as separate stages. Check the scheme's official payment-status guidance and raise a reference-based enquiry through the published channel."
    }
  ],
  "sourceHints": [
    "National Scholarship Portal: https://scholarships.gov.in/ — confirm the specific scheme, academic year, current notice and dashboard status.",
    "Public Financial Management System: https://pfms.nic.in/ — use only where the scheme directs applicants to PFMS for payment tracking; payment status is not renewal approval.",
    "Ministry/State scholarship department and institution nodal officer: locate contact details only from the current official scheme notice."
  ],
  "workflow": {
    "heading": "Prepare a renewal / follow-up record",
    "description": "This is a session-only preparation aid. It does not submit an application, retrieve a live status, change school records or contact an authority. Do not enter passwords, OTPs, Aadhaar numbers, bank credentials or full personal identifiers.",
    "fields": [
      {
        "name": "scheme",
        "label": "Scholarship / scheme name",
        "type": "text",
        "required": true,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "year",
        "label": "Academic year",
        "type": "text",
        "required": true,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "institution",
        "label": "Institution / nodal office",
        "type": "text",
        "required": false,
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "status",
        "label": "Exact portal status (no ID/credentials)",
        "type": "select",
        "required": true,
        "options": [
          "Select status",
          "Draft / not submitted",
          "Submitted",
          "Pending at institution",
          "Pending at department",
          "Correction required",
          "Approved",
          "Payment processing",
          "Payment credited",
          "Rejected / returned",
          "Not sure"
        ],
        "placeholder": "Enter only information needed for preparation"
      },
      {
        "name": "deadline",
        "label": "Deadline shown on current official notice",
        "type": "date",
        "required": false
      },
      {
        "name": "followup",
        "label": "Next follow-up date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Verify the current official instructions for the exact scheme, school or authority.",
      "Record the exact status wording and the date it was viewed; do not infer a decision from an incomplete status.",
      "Ask the responsible office to identify missing information and the official correction route.",
      "Keep acknowledgements and reference numbers privately and use only published secure follow-up channels."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary government, board, school or scheme authority sources. Record the exact URL, jurisdiction, publication/effective date and last-verified date before presenting any deadline or rule as current.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect credentials, OTPs, Aadhaar, bank details or unnecessary student records."
  }
};
