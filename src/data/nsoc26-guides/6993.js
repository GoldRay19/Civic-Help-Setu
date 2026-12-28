export default {
  "id": "6993",
  "title": "[NSOC26][level2][feature] Old Age Pension Bank Account Update Guide",
  "summary": "Prepare a safe request to update pension bank details by identifying the pension scheme and disbursing authority, checking the approved change process and retaining a private acknowledgement.",
  "focus": "Bank-detail changes must be made only through the pension authority's verified process. Scheme rules, forms, verification and payment cycles vary; this guide never collects account numbers or bank credentials.",
  "jurisdictionNote": "Old-age pension arrangements differ across central, State/UT and local schemes, banks, treasuries and payment systems. Confirm the exact scheme and pension disbursing authority before following any change procedure.",
  "steps": [
    {
      "title": "Identify the responsible authority",
      "detail": "Identify the pension scheme, State/UT, administering department and disbursing authority from the latest official pension communication. Do not post the pension payment order or identity details here."
    },
    {
      "title": "Confirm the current official process",
      "detail": "Contact the scheme authority or bank through its verified official channel to confirm whether bank-detail changes are handled by the treasury, department, bank or an authorised portal."
    },
    {
      "title": "Obtain the required instructions",
      "detail": "Obtain the current official form and document list directly from that authority. Ask whether in-person verification, bank certification or other checks are required for the specific scheme."
    },
    {
      "title": "Protect sensitive information",
      "detail": "Prepare the requested documents privately. Never provide an OTP, PIN, password, full account number or card details to an agent or in this guide."
    },
    {
      "title": "Submit or register through the authority",
      "detail": "Submit the change request only through the authority's secure official channel and obtain a dated acknowledgement or reference. Do not assume a bank update automatically updates the pension department record."
    },
    {
      "title": "Verify the outcome and follow up",
      "detail": "Check the update through the pension authority's official status channel and confirm the next payment using the bank/authority's published process. Escalate a mismatch with the private reference through the official grievance route."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Pension scheme and disbursing authority identified",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-2",
      "label": "Current bank-detail change instructions obtained",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-3",
      "label": "Responsible office (bank / treasury / department) confirmed",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-4",
      "label": "Official form and document requirements checked",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-5",
      "label": "Documents prepared privately without exposing credentials",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-6",
      "label": "Change request submitted through secure official channel",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-7",
      "label": "Dated acknowledgement/reference retained privately",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-8",
      "label": "Updated record and next payment checked through official channel",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    }
  ],
  "scenarios": [
    {
      "title": "Bank account is closed or inactive",
      "response": "Ask the pension authority how to update the nominated account and whether the scheme requires a specific bank certification. Do not route payments through an intermediary."
    },
    {
      "title": "Bank says the details are updated but pension record is unchanged",
      "response": "Ask the disbursing authority to confirm the pension record update separately and provide a secure reference-based follow-up."
    },
    {
      "title": "Caller asks for OTP or PIN to process the change",
      "response": "Stop the interaction. Do not share OTPs, PINs or passwords; contact the bank and pension authority using independently verified official numbers."
    }
  ],
  "sourceHints": [
    "National Social Assistance Programme: https://nsap.nic.in/ — official NSAP information; confirm whether the pensioner's scheme is covered and consult State/UT implementation instructions.",
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT pension services and official department links.",
    "The pension disbursing bank, treasury or State/UT social welfare department is the primary source for account-change instructions for the specific pension."
  ],
  "workflow": {
    "heading": "Prepare an OPD / pension update enquiry",
    "description": "This local preparation session does not book a hospital appointment, access a medical record, change a bank account or check pension payment status. Never enter patient identifiers, account numbers, Aadhaar, OTPs, PINs, passwords or bank credentials.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "scheme",
        "label": "Pension scheme name",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "authority",
        "label": "Disbursing authority",
        "type": "select",
        "required": true,
        "options": [
          "Bank",
          "Treasury",
          "State/UT department",
          "Central pension authority",
          "Not sure — confirm first"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "changeReason",
        "label": "Reason for account update",
        "type": "select",
        "required": true,
        "options": [
          "Account closed",
          "Account inactive",
          "Bank merger / branch change",
          "Correction of record",
          "Other"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "requestDate",
        "label": "Request submission date",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "Authority-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not submitted",
          "Instructions requested",
          "Documents required",
          "Submitted",
          "Acknowledged",
          "Under verification",
          "Updated",
          "Unresolved"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "followup",
        "label": "Next follow-up date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Verify the current process with the hospital or pension disbursing authority for the exact location and scheme.",
      "Use only an official secure portal, counter or verified contact channel for submission.",
      "Retain acknowledgement and reference details privately; do not share credentials with agents.",
      "If an urgent medical or financial safety issue exists, use the authority's published urgent route rather than waiting on this guide."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary hospital, State/UT health, pension department, treasury or bank sources. Record jurisdiction, exact URL, publication/effective date and last-verified date. Do not claim live appointment or payment status.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect patient health data, account numbers, Aadhaar, OTPs, PINs, passwords or bank credentials."
  }
};
