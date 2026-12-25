export default {
  "id": "municipal-garbage-bin-overflow-reporting",
  "title": "Public Municipal Garbage Bin Overflow Reporting Guide",
  "summary": "Prepare a location-safe municipal sanitation complaint with a clear issue description, time observed and follow-up record.",
  "focus": "Supports structured reporting and acknowledgement tracking; it does not publish a resident's exact home location or claim a complaint has been submitted.",
  "jurisdictionNote": "Waste collection schedules, bin ownership, ward responsibility and complaint channels vary by urban local body and service contractor. Confirm the correct municipal ward and official reporting route.",
  "steps": [
    {
      "title": "Identify the urban local body and ward responsible for the public bin.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Check whether the bin is municipal, market-managed or maintained by another agency.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Record the observation date, approximate public landmark and issue type.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Use the municipality's official grievance portal, app, helpline or ward office.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Save the complaint number and any permitted evidence reference.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Follow up through the published escalation route if service is not restored.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Confirm municipality and ward",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Select bin or public-area issue type",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Record date and approximate public landmark",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Avoid including private home addresses or identifiable bystanders",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Submit through official municipal channel",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Save complaint number and follow-up date",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Bin remains full after collection day",
      "response": "Check the published collection schedule and submit a dated follow-up with the original complaint reference."
    },
    {
      "title": "Waste is hazardous or creates immediate danger",
      "response": "Use the municipality's urgent sanitation or public-health reporting channel and keep a safe distance."
    },
    {
      "title": "Complaint is marked resolved but issue remains",
      "response": "Reopen or escalate using the portal's appeal process and attach a fresh observation if permitted."
    }
  ],
  "sourceHints": [
    "Swachh Bharat Mission - Urban: https://sbmurban.org/",
    "Use the relevant municipal corporation, municipality or cantonment board's official grievance portal."
  ],
  "workflow": {
    "heading": "Build a safe preparation record",
    "description": "Complete the details you know. This stays in the current page session; it does not contact an authority or submit an application.",
    "fields": [
      {
        "name": "municipality",
        "label": "Municipality / urban local body",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "ward",
        "label": "Ward number or name",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "issueType",
        "label": "Issue observed",
        "type": "select",
        "required": true,
        "options": [
          "Overflowing bin",
          "Missed collection",
          "Damaged bin",
          "Scattered waste",
          "Unsafe / hazardous waste"
        ],
        "placeholder": ""
      },
      {
        "name": "landmark",
        "label": "Nearby public landmark (not home address)",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "observedAt",
        "label": "Date observed",
        "type": "date",
        "required": true,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Share only a public landmark or ward-level location unless the official form requires more.",
      "Do not photograph or upload identifiable people, vehicle plates or private property unnecessarily.",
      "Keep the complaint reference for follow-up; this workspace does not submit the report."
    ]
  }
};
