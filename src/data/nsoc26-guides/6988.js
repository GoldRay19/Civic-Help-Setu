export default {
  "id": "6988",
  "title": "[NSOC26][level2][feature] Caste Certificate Document Checklist and Correction Workflow",
  "summary": "Help applicants identify the competent caste-certificate issuing authority, prepare the current document checklist and request correction of an error through the official process.",
  "focus": "Certificate categories, evidence, verification and correction routes are State/UT-specific and may depend on the purpose and applicable rules. The guide does not determine caste status or eligibility.",
  "jurisdictionNote": "Use the current State/UT revenue or social justice department notification and the exact certificate purpose. Do not apply another State's rules or assume one document list is universal.",
  "steps": [
    {
      "title": "Confirm the certificate type and purpose",
      "detail": "Identify the State/UT, district, issuing authority and intended use of the certificate. Confirm the exact certificate category and format required by the receiving institution or scheme."
    },
    {
      "title": "Locate the competent official service",
      "detail": "Open the competent State/UT e-District or revenue department portal and locate the current certificate application or correction instructions."
    },
    {
      "title": "Check the current jurisdiction rules",
      "detail": "Read the current official criteria and document checklist. Confirm accepted lineage, residence, identity or other evidence only where the relevant authority's notice requires it."
    },
    {
      "title": "Choose the correct application route",
      "detail": "For an existing certificate with an error, identify whether the authority treats the issue as a correction, reissue, appeal or fresh application. Ask the issuing office before submitting a duplicate request."
    },
    {
      "title": "Prepare and submit securely",
      "detail": "Prepare only the evidence requested and submit through the official portal or office. Keep identity documents and certificate numbers private; do not upload them to this guide."
    },
    {
      "title": "Retain acknowledgement and verify acceptance",
      "detail": "Retain the acknowledgement and follow up with the issuing authority. If refused or returned, request the written reason and use the published correction or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "State/UT, district and issuing authority identified",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-2",
      "label": "Intended use and required certificate format confirmed",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-3",
      "label": "Current official application/correction notice located",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-4",
      "label": "Current document checklist and accepted alternatives reviewed",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-5",
      "label": "Correction vs reissue vs fresh application route confirmed",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-6",
      "label": "Official submission channel and any fee checked",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement retained privately",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-8",
      "label": "Written reason and appeal route identified if needed",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    }
  ],
  "scenarios": [
    {
      "title": "Name or date of birth differs across records",
      "response": "Ask the issuing authority which underlying record must be corrected first and what evidence it accepts. Do not alter certificates or submit inconsistent affidavits without official guidance."
    },
    {
      "title": "Certificate was issued in another State",
      "response": "Confirm with the receiving authority whether that certificate is acceptable for the intended purpose and whether a new local process is required."
    },
    {
      "title": "Correction request is rejected",
      "response": "Request the specific reason and the applicable rule in writing, then use the official review or appeal mechanism if one is provided."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discover State/UT caste certificate and e-District services.",
    "State/UT Revenue Department, Social Justice Department or designated district authority — primary source for eligibility, documents, correction and appeal procedures.",
    "The receiving institution's current notice — confirm the certificate format and issue-date requirements for the intended purpose."
  ],
  "workflow": {
    "heading": "Prepare a certificate application or correction enquiry",
    "description": "This guide does not decide legal status, issue a certificate or submit documents. Confirm requirements with the competent State/UT authority. Do not enter Aadhaar, certificate numbers, sensitive family records or passwords.",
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
        "name": "authority",
        "label": "Issuing authority",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "purpose",
        "label": "Intended use",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "requestType",
        "label": "Request type",
        "type": "select",
        "required": true,
        "options": [
          "Fresh application",
          "Correction of existing certificate",
          "Reissue / replacement",
          "Appeal / review",
          "Not sure"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "errorType",
        "label": "Correction issue (if applicable)",
        "type": "select",
        "required": false,
        "options": [
          "Name",
          "Date of birth",
          "Address / residence",
          "Category / record mismatch",
          "Other / not applicable"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "requestDate",
        "label": "Submission date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Confirm the certificate type required for the intended purpose.",
      "Read the current State/UT notification and receiving institution notice.",
      "Use only the competent authority's official submission channel.",
      "Keep acknowledgements and personal documents private; request written clarification where rules are unclear."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary State/UT revenue/social justice and receiving-institution notices. Record exact URL, jurisdiction, publication/effective date and last-verified date; do not invent qualifying periods or validity.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect caste identity details beyond public guidance, certificate numbers, Aadhaar or sensitive family records."
  }
};
