export default {
  "id": "6987",
  "title": "[NSOC26][level2][feature] Domicile Certificate Application and Renewal Guide",
  "summary": "Help residents identify the State/UT domicile certificate authority, check the current residence criteria and prepare a fresh application or renewal enquiry.",
  "focus": "Domicile, residence and permanent-resident certificates can have different legal meanings and validity rules across States/UTs and intended uses. This guide does not decide residence eligibility.",
  "jurisdictionNote": "Confirm the State/UT, district, certificate type and purpose. Receiving institutions may require a particular format or issue date; follow the current official notice rather than a generic rule.",
  "steps": [
    {
      "title": "Confirm the certificate type and purpose",
      "detail": "Identify whether the receiving institution requires a domicile, permanent-resident, residence or another specific certificate. These terms may not be interchangeable."
    },
    {
      "title": "Locate the competent official service",
      "detail": "Locate the current State/UT revenue, district administration or e-District service for the required certificate type."
    },
    {
      "title": "Check the current jurisdiction rules",
      "detail": "Read the official residence criteria, qualifying period (if any), applicant category and accepted evidence for the selected State/UT. Do not infer a qualifying period from another jurisdiction."
    },
    {
      "title": "Choose the correct application route",
      "detail": "Check whether the request is a fresh application, renewal, reissue or correction. Confirm whether the certificate has a printed validity period or whether the receiving authority sets an issue-date requirement."
    },
    {
      "title": "Prepare and submit securely",
      "detail": "Prepare only the current official document list and submit through the competent portal or office. Keep personal documents and certificate numbers private."
    },
    {
      "title": "Retain acknowledgement and verify acceptance",
      "detail": "Retain the acknowledgement and verify the issued certificate's details and intended-use acceptance with the receiving institution before relying on it."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Exact certificate type and intended use identified",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-2",
      "label": "State/UT and competent issuing authority confirmed",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-3",
      "label": "Current residence criteria and qualifying period checked",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-4",
      "label": "Accepted evidence and document formats verified",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-5",
      "label": "Fresh / renewal / reissue / correction route identified",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-6",
      "label": "Receiving authority's format and issue-date rules checked",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-7",
      "label": "Official submission acknowledgement retained",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    },
    {
      "id": "check-8",
      "label": "Issued certificate checked for accuracy and acceptance",
      "detail": "Verify with the current State/UT authority and receiving institution; keep personal documents private."
    }
  ],
  "scenarios": [
    {
      "title": "Applicant has lived in more than one State",
      "response": "Ask the issuing and receiving authorities which residence evidence and jurisdiction rules apply to the specific purpose. Do not assume the longest stay alone determines eligibility."
    },
    {
      "title": "Receiving institution rejects an older certificate",
      "response": "Request its current notice specifying the acceptable issue date or format and confirm with the issuing authority whether renewal is available."
    },
    {
      "title": "Address proof is in another family member's name",
      "response": "Ask the authority which relationship or residence evidence is accepted. Do not submit altered or misleading proof."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT domicile and residence certificate services.",
    "State/UT Revenue Department or e-District portal — primary source for residence criteria, application route, renewal and issuing authority.",
    "The receiving institution's current admission/recruitment/scheme notice — confirm the accepted certificate type and issue date."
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
        "name": "certificateType",
        "label": "Required certificate type",
        "type": "select",
        "required": true,
        "options": [
          "Domicile",
          "Permanent resident",
          "Residence certificate",
          "Other / confirm"
        ],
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
          "Renewal",
          "Reissue",
          "Correction",
          "Not sure"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "residenceEvidence",
        "label": "Residence evidence to confirm with authority",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "issueDate",
        "label": "Existing certificate issue date (if any)",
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
