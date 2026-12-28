export default {
  "id": "6996",
  "title": "[NSOC26][level2][feature] Jan Aushadhi Kendra Availability and Location Directory",
  "summary": "Help residents find an official Pradhan Mantri Bhartiya Janaushadhi Kendra listing, confirm its address and opening details, and ask the outlet about current product availability without assuming live stock.",
  "focus": "A directory listing does not guarantee that a Kendra is open now or that a particular medicine is in stock. Confirm availability and suitability directly with the pharmacist/health professional.",
  "jurisdictionNote": "Kendra listings, operating status, address changes and product availability can change. Verify the outlet against the official PMBJP source and contact it through a published channel before travelling.",
  "steps": [
    {
      "title": "Identify the record or directory",
      "detail": "Open the official PMBJP/Jan Aushadhi source and locate its current Kendra search or directory facility, if available."
    },
    {
      "title": "Search the official source",
      "detail": "Search by State/UT, district, town or PIN code. Record the Kendra name and address exactly as shown by the official source."
    },
    {
      "title": "Check listing and scope",
      "detail": "Check whether the listing includes an official Kendra identifier, contact channel and current operating information. If a listing is incomplete, confirm it with the scheme operator before relying on it."
    },
    {
      "title": "Confirm current availability",
      "detail": "Contact the Kendra through a verified published channel to ask whether it is currently operating and whether the requested product is available. This guide has no live inventory connection."
    },
    {
      "title": "Use the competent professional or authority",
      "detail": "Ask the pharmacist or treating clinician about the appropriate medicine and prescription requirements. Do not substitute medicines based only on price or this directory."
    },
    {
      "title": "Report a mismatch and retain evidence",
      "detail": "If the address or listing appears incorrect, report it through the official PMBJP/authority contact route and record the date and reference privately."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Official PMBJP source opened",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-2",
      "label": "State/UT, district or PIN code search criteria selected",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-3",
      "label": "Kendra name and address checked against official listing",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-4",
      "label": "Current operation confirmed directly before travel",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-5",
      "label": "Product availability checked directly with Kendra",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-6",
      "label": "Prescription/clinical suitability discussed with qualified professional where needed",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-7",
      "label": "Listing discrepancy reported through official channel if required",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    },
    {
      "id": "check-8",
      "label": "No medicine or personal health information posted publicly",
      "detail": "Confirm through the current official source or responsible facility; keep sensitive records private."
    }
  ],
  "scenarios": [
    {
      "title": "Kendra appears in the directory but does not answer",
      "response": "Do not assume it is open or stocked. Check for another official listing or contact the scheme operator using its published channel."
    },
    {
      "title": "Requested product is unavailable",
      "response": "Ask the pharmacist about availability and consult the treating clinician before considering any alternative. The guide does not recommend substitutions."
    },
    {
      "title": "Address differs from the official listing",
      "response": "Confirm the current address with the scheme's official channel and report the mismatch; avoid relying on unverified map pins or forwarded messages."
    }
  ],
  "sourceHints": [
    "Pharmaceuticals & Medical Devices Bureau of India (PMBI): https://janaushadhi.gov.in/ — official PMBJP/Kendra and scheme information; confirm the current Kendra search feature and listing.",
    "Department of Pharmaceuticals: https://pharmaceuticals.gov.in/ — official programme and policy notices.",
    "For medicine suitability, use a registered pharmacist and treating clinician; a directory is not a prescription or clinical recommendation."
  ],
  "workflow": {
    "heading": "Prepare an official record or directory enquiry",
    "description": "This guide does not retrieve personal medical records, show live stock, recommend treatment or change a government record. Use official secure portals directly. Never enter OTPs, passwords, Aadhaar numbers, patient identifiers or medical records here.",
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
        "label": "District / town",
        "type": "text",
        "required": true,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "pin",
        "label": "PIN code (optional)",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "kendra",
        "label": "Kendra name / official identifier",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "address",
        "label": "Address shown in official listing",
        "type": "text",
        "required": false,
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "availability",
        "label": "Availability confirmed directly?",
        "type": "select",
        "required": true,
        "options": [
          "Not contacted",
          "Awaiting response",
          "Confirmed by Kendra",
          "Unavailable",
          "Could not verify"
        ],
        "placeholder": "Enter non-sensitive preparation details only"
      },
      {
        "name": "checked",
        "label": "Date listing was checked",
        "type": "date",
        "required": true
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
