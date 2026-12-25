export default {
  "id": "senior-citizen-legal-services-authority-contact",
  "title": "Senior Citizen Public Legal Services Authority Contact Guide",
  "summary": "Find the appropriate legal services authority for free legal aid information and prepare a safe contact enquiry.",
  "focus": "Helps identify the District, State or national legal services authority and prepare an enquiry without promising eligibility or legal representation.",
  "jurisdictionNote": "Legal services authority offices and contact details are jurisdiction-specific. Confirm current office details, eligibility rules and clinic timings directly through official NALSA or State/District Legal Services Authority channels.",
  "steps": [
    {
      "title": "Identify the district where assistance is needed.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Check the official NALSA directory for the relevant State Legal Services Authority.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Locate the District Legal Services Authority or Taluk Legal Services Committee contact route.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Confirm senior-citizen assistance, legal aid eligibility and appointment requirements.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Prepare a short, non-sensitive summary and list of questions.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Record the date, office contacted and any official acknowledgement.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify district and State",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Locate official SLSA / DLSA contact listing",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Verify address, phone and office hours from an official page",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Ask about legal aid eligibility and senior-citizen clinics",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Prepare only necessary papers for an appointment",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Record acknowledgement and follow-up date",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Phone number does not connect",
      "response": "Use the current official directory or visit the district court complex help desk; avoid unverified numbers from social media."
    },
    {
      "title": "Asked to pay an intermediary",
      "response": "Confirm whether the service is free and whether any officially notified charge applies directly with the authority."
    },
    {
      "title": "Matter is urgent or involves immediate safety",
      "response": "Use appropriate emergency services or a qualified local professional; a directory enquiry is not an emergency response."
    }
  ],
  "sourceHints": [
    "National Legal Services Authority: https://nalsa.gov.in/",
    "Confirm State and District Legal Services Authority details through the official State judiciary or SLSA website."
  ],
  "workflow": {
    "heading": "Build a safe preparation record",
    "description": "Complete the details you know. This stays in the current page session; it does not contact an authority or submit an application.",
    "fields": [
      {
        "name": "state",
        "label": "State / Union Territory",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "district",
        "label": "District",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "enquiryType",
        "label": "Type of assistance",
        "type": "select",
        "required": true,
        "options": [
          "Legal aid eligibility",
          "Advice clinic",
          "Mediation / settlement information",
          "Senior citizen rights",
          "Other / not sure"
        ],
        "placeholder": ""
      },
      {
        "name": "preferredContact",
        "label": "Preferred contact method",
        "type": "select",
        "required": false,
        "options": [
          "Phone",
          "Email",
          "In-person visit"
        ],
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Use only contact details listed by NALSA, SLSA, DLSA or the official judiciary site.",
      "Ask what documents are required before sharing any copies.",
      "Do not enter Aadhaar, bank details, case passwords or private legal documents in this guide."
    ]
  }
};
