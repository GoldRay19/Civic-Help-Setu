export default {
  "id": "6997",
  "title": "[NSOC26][level2][feature] Vaccination Record Download and Correction Guidance",
  "summary": "Help residents locate the official vaccination-record service, download an available certificate and prepare a correction request when demographic or dose details appear incorrect.",
  "focus": "The record system, correction permissions and accepted evidence depend on the vaccination programme and issuing authority. This guide does not access personal health records or guarantee a correction.",
  "jurisdictionNote": "COVID-19 vaccination records and other immunisation records may use different systems and authorities. Confirm the programme, record issuer, applicant role and current correction process before acting.",
  "steps": [
    {
      "title": "Identify the record or directory",
      "detail": "Identify which vaccination programme and record is involved (for example, COVID-19 or a State/UT routine-immunisation record). Do not assume one portal covers every programme."
    },
    {
      "title": "Search the official source",
      "detail": "Open the official portal or health-system channel named by the issuing authority. Use the portal's own secure sign-in; never enter OTPs, passwords or identity numbers in this guide."
    },
    {
      "title": "Check listing and scope",
      "detail": "Download a certificate only through the official record service where that programme supports it. Check the name, date, dose details and issuing authority locally without uploading the certificate here."
    },
    {
      "title": "Confirm current availability",
      "detail": "If a field is incorrect, locate the portal's current correction/helpdesk instructions and confirm which fields can be changed and what evidence is accepted."
    },
    {
      "title": "Use the competent professional or authority",
      "detail": "Submit a correction only through the official secure channel. Keep the request acknowledgement and any reference number private; do not post medical or identity records publicly."
    },
    {
      "title": "Report a mismatch and retain evidence",
      "detail": "If the portal cannot locate the record or the correction remains unresolved, contact the issuing vaccination facility or competent health authority using its published contact channel."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Vaccination programme and issuing authority identified",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-2",
      "label": "Official record portal or facility channel confirmed",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-3",
      "label": "Secure sign-in completed only on official portal",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-4",
      "label": "Certificate details reviewed locally",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-5",
      "label": "Correction rules and accepted evidence checked",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-6",
      "label": "Correction request submitted through official channel if supported",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement retained privately",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-8",
      "label": "Unresolved issue routed to issuing facility or health authority",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    }
  ],
  "scenarios": [
    {
      "title": "Certificate cannot be found",
      "response": "Check that the programme, registered contact and issuing facility are correct. Ask the issuing facility or official helpdesk how to recover the record; do not share OTPs with anyone."
    },
    {
      "title": "Name or demographic detail is incorrect",
      "response": "Use the official correction process and provide only the evidence it requests. Do not create or edit a certificate outside the issuing system."
    },
    {
      "title": "Dose information appears incomplete",
      "response": "Contact the vaccination facility or record-issuing authority and request reconciliation against its official register. The guide cannot inspect or alter medical records."
    }
  ],
  "sourceHints": [
    "CoWIN: https://www.cowin.gov.in/ — official COVID-19 vaccination service; use current portal guidance for supported certificate and correction actions.",
    "Ministry of Health and Family Welfare: https://mohfw.gov.in/ — official national health notices and programme information.",
    "For routine immunisation records, confirm the State/UT health department and issuing facility's official record process; do not assume CoWIN applies."
  ],
  "workflow": {
    "heading": "Prepare an official record or directory enquiry",
    "description": "This guide does not retrieve personal medical records, show live stock, recommend treatment or change a government record. Use official secure portals directly. Never enter OTPs, passwords, Aadhaar numbers, patient identifiers or medical records here.",
    "fields": [
      {
        "name": "programme",
        "label": "Vaccination programme",
        "type": "select",
        "required": true,
        "options": [
          "COVID-19",
          "Routine immunisation / child health",
          "Other / confirm with health authority"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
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
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "issuer",
        "label": "Issuing facility / authority",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "recordIssue",
        "label": "Issue type",
        "type": "select",
        "required": true,
        "options": [
          "Cannot locate record",
          "Download certificate",
          "Name / demographic correction",
          "Dose / date discrepancy",
          "Other"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "requestDate",
        "label": "Official correction request date",
        "type": "date",
        "required": false
      },
      {
        "name": "status",
        "label": "Portal / facility response",
        "type": "select",
        "required": true,
        "options": [
          "Not submitted",
          "Submitted",
          "Acknowledged",
          "Under review",
          "Additional evidence requested",
          "Corrected",
          "Unresolved",
          "Unknown"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      }
    ],
    "nextSteps": [
      "Confirm the programme or scheme and the competent issuing authority.",
      "Check the official source and record the date checked; a directory listing is not proof of live availability.",
      "Use the issuing facility, pharmacist or health authority's published channel for confirmation or correction.",
      "Keep acknowledgements and private reference numbers secure; do not post patient or medical data publicly."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use official health department, programme operator, regulator or PMBJP sources. Record exact URL, jurisdiction, publication/effective date and last-verified date; never represent live stock or personal-record access unless a real verified integration exists.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "No collection of patient identifiers, vaccination certificates, health details, OTPs, passwords or credentials."
  }
};
