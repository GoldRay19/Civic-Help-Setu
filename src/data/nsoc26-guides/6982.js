export default {
  "id": "6982",
  "title": "[NSOC26][level2][feature] Public Park Facility Complaint and Repair Request Guide",
  "summary": "Help residents prepare a public-park facility complaint by identifying the park-owning authority, describing the defect safely and selecting the correct official maintenance or grievance channel.",
  "focus": "Park ownership, maintenance contractor, complaint portal and repair priority vary by municipal body, development authority, forest department or other local agency. This guide does not dispatch a crew or promise a repair.",
  "jurisdictionNote": "Confirm the park's managing authority from its official signage or local-government directory. Do not assume the nearest municipal body is responsible for every park.",
  "steps": [
    {
      "title": "Identify the service area and authority",
      "detail": "Identify the park name, locality and managing authority. Check official signage, municipal/development authority records or the department's public park directory."
    },
    {
      "title": "Check the official schedule or asset record",
      "detail": "Describe the issue factually (for example, damaged play equipment, lighting, path, drinking-water point, toilet or accessibility barrier). Avoid including personal details or photographing identifiable people unnecessarily."
    },
    {
      "title": "Classify the issue correctly",
      "detail": "Check the authority's official complaint channel and whether the park has a dedicated maintenance, engineering or public grievance process."
    },
    {
      "title": "Prepare a privacy-safe report",
      "detail": "Prepare the location description and supporting evidence. Do not enter private addresses or upload images containing children or identifiable bystanders to this guide."
    },
    {
      "title": "Submit through the local authority",
      "detail": "Submit the complaint through the competent authority's official portal, app, helpline or office and retain the dated acknowledgement/reference."
    },
    {
      "title": "Follow up and verify the outcome",
      "detail": "If no action is recorded, follow up using the published escalation route and request the responsible department, work-order reference or written status. Do not claim a repair is complete until verified on site or by the authority."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Park location and managing authority identified",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-2",
      "label": "Facility defect category selected",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-3",
      "label": "Issue described with date and precise public location",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-4",
      "label": "Official complaint channel and jurisdiction confirmed",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-5",
      "label": "Evidence reviewed for privacy and safety",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-6",
      "label": "Complaint submitted through official channel",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-7",
      "label": "Acknowledgement/work-order reference retained privately",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-8",
      "label": "Follow-up and escalation route identified",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    }
  ],
  "scenarios": [
    {
      "title": "Park belongs to a development authority rather than municipality",
      "response": "Use the park owner's official complaint route. Ask the municipal body to identify the competent agency if ownership is unclear."
    },
    {
      "title": "Defect creates an immediate safety hazard",
      "response": "Keep people away if safe to do so and notify the park authority or local emergency service through its published urgent channel. Do not attempt unsafe repairs."
    },
    {
      "title": "Complaint is marked resolved but defect remains",
      "response": "Document the current condition safely and request reinspection through the authority's official grievance process, referencing the original complaint privately."
    }
  ],
  "sourceHints": [
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for municipal and State/UT complaint services.",
    "CPGRAMS: https://pgportal.gov.in/ — central grievance route only where the responsible public authority and issue fall within its scope.",
    "Park-owning municipal body, development authority or State/UT department — primary source for local maintenance reporting and escalation."
  ],
  "workflow": {
    "heading": "Prepare a local civic-service complaint",
    "description": "This is a preparation aid only. It does not send a complaint, dispatch a crew, create a work order or verify a repair. Use the responsible local authority's official channel. Do not enter private home addresses, phone numbers or identifiable personal details.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "district",
        "label": "District / city",
        "type": "text",
        "required": true,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "park",
        "label": "Park name / public landmark",
        "type": "text",
        "required": true,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "authority",
        "label": "Managing authority",
        "type": "text",
        "required": false,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "facility",
        "label": "Facility affected",
        "type": "select",
        "required": true,
        "options": [
          "Play equipment",
          "Lighting / electrical",
          "Path / accessibility",
          "Drinking water",
          "Toilet / sanitation",
          "Waste / cleanliness",
          "Other"
        ],
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "issueDate",
        "label": "Date issue observed",
        "type": "date",
        "required": true
      },
      {
        "name": "complaintStatus",
        "label": "Authority-reported status",
        "type": "select",
        "required": true,
        "options": [
          "Not submitted",
          "Submitted",
          "Acknowledged",
          "Assigned",
          "Work order issued",
          "Marked resolved",
          "Unresolved",
          "Unknown"
        ],
        "placeholder": "Enter public-location and non-sensitive details only"
      }
    ],
    "nextSteps": [
      "Confirm the asset/service owner and ward or service zone.",
      "Check the current schedule or maintenance notice and record the date viewed.",
      "Submit a factual report through the official local channel and retain its acknowledgement privately.",
      "Use the published escalation route for repeated or unresolved issues; verify resolution before marking the matter complete."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use official municipal, development authority or State/UT department sources. Record exact local jurisdiction, URL, publication/effective date and last-verified date. Never invent ward schedules, contractor assignments or service status.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect household identities, phone numbers, children's images or unnecessary personal location data."
  }
};
