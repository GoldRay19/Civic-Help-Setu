export default {
  "id": "senior-citizen-utility-doorstep-service-verification",
  "title": "Senior Citizen Public Utility Doorstep Service Verification Guide",
  "summary": "Verify whether a public utility offers doorstep service for senior citizens and prepare a safe request or follow-up.",
  "focus": "Checks official eligibility, service scope, staff identification and published charges. It does not claim that a doorstep visit is available everywhere.",
  "jurisdictionNote": "Doorstep services are utility- and jurisdiction-specific. Electricity, water, gas and municipal providers have different eligibility, appointment and fee policies.",
  "steps": [
    {
      "title": "Identify the utility provider and service area.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Search the provider's official website for senior-citizen or doorstep provisions.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Confirm eligible customer category, supported tasks and appointment process.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Verify whether the service is free or has an officially published fee.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Ask how visiting staff are identified and how payment is handled.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Record the request reference and use the provider's official escalation channel.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify utility and service provider",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-2",
      "label": "Check official doorstep-service notice",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-3",
      "label": "Confirm service area and eligibility",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-4",
      "label": "Verify task scope and appointment method",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-5",
      "label": "Check published fee and staff identification",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-6",
      "label": "Save request reference and follow-up route",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    }
  ],
  "scenarios": [
    {
      "title": "Caller offers an unrequested home visit",
      "response": "Do not share OTPs, PINs or cash; independently call the utility using its official published number."
    },
    {
      "title": "Service is not listed for the area",
      "response": "Ask whether an accessible alternative channel or authorised representative process exists."
    },
    {
      "title": "A fee is requested during a visit",
      "response": "Check the published tariff and insist on an official receipt through the approved payment process."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/",
    "Use the official electricity distribution company, water board, gas provider or municipal utility website."
  ],
  "workflow": {
    "heading": "Prepare a safe service enquiry",
    "description": "This session-only worksheet does not contact an authority or submit a request. Do not enter sensitive identifiers.",
    "fields": [
      {
        "name": "utility",
        "label": "Utility type",
        "type": "select",
        "required": true,
        "options": [
          "Electricity",
          "Water",
          "Piped gas",
          "Municipal utility",
          "Other public utility"
        ]
      },
      {
        "name": "provider",
        "label": "Provider / service area",
        "type": "text",
        "required": true
      },
      {
        "name": "task",
        "label": "Doorstep task to verify",
        "type": "select",
        "required": true,
        "options": [
          "Bill payment assistance",
          "Meter reading / inspection",
          "Connection or service request",
          "Complaint support",
          "Document delivery",
          "Other"
        ]
      },
      {
        "name": "notice",
        "label": "Official service notice URL (optional)",
        "type": "url",
        "required": false
      }
    ],
    "nextSteps": [
      "Never allow an unverified visitor to collect cash, OTPs, passwords or bank credentials.",
      "Confirm appointments directly with the utility using its published official number.",
      "Do not share a senior citizen's exact home address in public notes or screenshots."
    ]
  }
};
