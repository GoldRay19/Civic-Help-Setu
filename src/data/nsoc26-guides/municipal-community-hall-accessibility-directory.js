export default {
  "id": "municipal-community-hall-accessibility-directory",
  "title": "Public Municipal Community Hall Accessibility Information Directory",
  "summary": "Build an accessibility enquiry checklist for municipal community halls covering step-free access, toilets, seating, communication and booking arrangements.",
  "focus": "Helps users verify accessibility features directly with the venue; it does not certify compliance or claim that a facility is accessible without current evidence.",
  "jurisdictionNote": "Community halls may be managed by municipalities, development authorities or other public bodies. Facility features, booking rules, accessibility standards and maintenance contacts vary by venue.",
  "steps": [
    {
      "title": "Identify the public authority and hall operator.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Find the official facility listing or booking page.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Ask about step-free entrance, lift, accessible toilet and circulation space.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Confirm seating, reserved spaces, signage and communication support.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Check accessible parking, drop-off and emergency arrangements.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Record the date and source of each accessibility confirmation.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Confirm hall name and managing authority",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Verify step-free entrance and internal routes",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Ask about accessible toilet and lift availability",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Check seating, hearing or communication support",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Confirm parking, drop-off and emergency access",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Record evidence date and contact source",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Website says accessible but details are missing",
      "response": "Ask the venue for specific features rather than relying on a general accessibility label."
    },
    {
      "title": "Lift is temporarily out of service",
      "response": "Request current status and an alternative accessible route before travelling."
    },
    {
      "title": "A booking request needs an accommodation",
      "response": "Contact the venue in advance and keep written confirmation of arrangements."
    }
  ],
  "sourceHints": [
    "Department of Empowerment of Persons with Disabilities: https://depwd.gov.in/",
    "Check the municipal corporation or facility operator's official hall directory and booking notice."
  ],
  "workflow": {
    "heading": "Build a safe preparation record",
    "description": "Complete the details you know. This stays in the current page session; it does not contact an authority or submit an application.",
    "fields": [
      {
        "name": "municipality",
        "label": "Municipality / public authority",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "hall",
        "label": "Community hall name",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "feature",
        "label": "Accessibility feature to verify",
        "type": "select",
        "required": true,
        "options": [
          "Step-free entrance",
          "Lift / ramp",
          "Accessible toilet",
          "Wheelchair seating / circulation",
          "Accessible parking / drop-off",
          "Signage or communication support"
        ],
        "placeholder": ""
      },
      {
        "name": "visitDate",
        "label": "Planned visit date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "officialUrl",
        "label": "Official facility listing URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official source URL"
      }
    ],
    "nextSteps": [
      "Ask for current, feature-specific confirmation before making a journey or booking.",
      "Do not infer accessibility from a building photo or a generic label.",
      "Record the source and date so outdated information can be rechecked."
    ]
  }
};
