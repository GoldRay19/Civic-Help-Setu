export default {
  "id": "6990",
  "title": "[NSOC26][level2][feature] EWS Certificate Application Process Navigator",
  "summary": "Help applicants identify the competent EWS certificate authority, locate the current State/UT application process and prepare a document enquiry without assuming one national eligibility test.",
  "focus": "EWS certificate criteria, income/asset rules, issuing authority, format and validity may depend on the relevant recruitment/admission notification and competent government instructions. This guide does not determine eligibility.",
  "jurisdictionNote": "Confirm the exact EWS category, purpose (admission, recruitment or another notified use), State/UT and issuing authority. Do not treat a certificate as universally valid for every purpose or institution.",
  "steps": [
    {
      "title": "Identify the certificate and jurisdiction",
      "detail": "Identify the intended use of the certificate and read the current admission, recruitment or scheme notice to confirm which EWS certificate format and issuing authority it accepts."
    },
    {
      "title": "Read the actual validity terms",
      "detail": "Locate the current State/UT e-District or competent revenue department process. Confirm whether the application is handled by a Tehsildar, SDM, district office or another notified authority."
    },
    {
      "title": "Check the receiving authority's notice",
      "detail": "Read the applicable official EWS criteria and certificate format, including the relevant financial year, family definition, income/asset conditions and reference period. Do not calculate eligibility from an old summary."
    },
    {
      "title": "Locate the official renewal channel",
      "detail": "Obtain the current official document checklist and confirm accepted proofs, self-declarations, verification steps and whether originals must be presented."
    },
    {
      "title": "Prepare and submit securely",
      "detail": "Prepare documents privately and apply only through the official portal or office. Do not upload identity, income or asset records to this guide or share credentials with agents."
    },
    {
      "title": "Confirm acceptance and retain evidence",
      "detail": "Retain the acknowledgement and confirm the certificate's validity period, issuing officer and intended-use acceptance with the receiving institution or authority."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Purpose and receiving institution/authority identified",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-2",
      "label": "Current EWS notice and accepted certificate format reviewed",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-3",
      "label": "State/UT and competent issuing authority confirmed",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-4",
      "label": "Applicable criteria and reference financial year checked",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-5",
      "label": "Current document checklist and accepted alternatives confirmed",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-6",
      "label": "Official application channel and fee (if any) verified",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement retained privately",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    },
    {
      "id": "check-8",
      "label": "Certificate validity and intended-use acceptance reconfirmed",
      "detail": "Confirm from the current issuing or receiving authority; keep certificate numbers and personal documents private."
    }
  ],
  "scenarios": [
    {
      "title": "Receiving institution specifies a particular format",
      "response": "Use the format and issuing-authority requirements in the current official admission/recruitment notice. Ask the institution for written clarification if the requirements conflict."
    },
    {
      "title": "Income or asset details are complex",
      "response": "Do not self-certify based on a generic calculator. Consult the competent revenue authority and the current official criteria for the relevant period."
    },
    {
      "title": "Certificate has expired or is from another State",
      "response": "Ask the receiving authority and issuing department whether a fresh certificate or a different format is required for the specific purpose."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT EWS and revenue certificate services.",
    "Department of Personnel and Training: https://dopt.gov.in/ — central EWS instructions where relevant to central recruitment; verify the current circular and purpose.",
    "State/UT Revenue Department or e-District portal — primary source for local application procedure, certificate format and issuing authority."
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
        "name": "purpose",
        "label": "Intended use",
        "type": "select",
        "required": true,
        "options": [
          "Education admission",
          "Government recruitment",
          "Scheme / other notified purpose",
          "Not sure"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "receivingAuthority",
        "label": "Receiving institution / authority",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "certificateType",
        "label": "Certificate format required",
        "type": "select",
        "required": true,
        "options": [
          "Central format",
          "State/UT format",
          "Institution-specific format",
          "Not confirmed"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "noticeDate",
        "label": "Date of current notice",
        "type": "date",
        "required": false
      },
      {
        "name": "applicationStatus",
        "label": "Preparation / application status",
        "type": "select",
        "required": true,
        "options": [
          "Not started",
          "Authority identified",
          "Documents being prepared",
          "Submitted",
          "Acknowledged",
          "Under verification",
          "Issued",
          "Clarification needed"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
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
