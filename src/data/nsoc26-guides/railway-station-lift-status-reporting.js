export default {
  "id": "railway-station-lift-status-reporting",
  "title": "Disability Public Railway Station Lift Status Reporting Guide",
  "summary": "Prepare an accessibility report for a station lift outage with station-level details and follow-up tracking.",
  "focus": "Supports reporting lift availability and route disruption; it does not display live lift telemetry or promise a repair timeline.",
  "jurisdictionNote": "Station facilities may be maintained by different railway divisions, metro agencies or contractors. Confirm the operator and official passenger assistance channel.",
  "steps": [
    {
      "title": "Identify station, operator and public station entrance or platform area.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Check the operator's official passenger assistance and complaint channels.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Record the lift identifier or location label if safely visible.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Describe whether the lift is out of service, inaccessible or showing an error.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Submit through the official channel and save the reference.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Ask staff about a safe accessible alternative; do not use restricted areas.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Confirm station and rail / metro operator",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-2",
      "label": "Record lift location or public identifier",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-3",
      "label": "Select outage or accessibility issue",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-4",
      "label": "Note date and approximate observation time",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-5",
      "label": "Use official passenger assistance channel",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-6",
      "label": "Save complaint reference and check status",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    }
  ],
  "scenarios": [
    {
      "title": "Lift is out of service and journey access is blocked",
      "response": "Contact station staff or assistance desk for a safe alternative route before proceeding."
    },
    {
      "title": "No complaint acknowledgement appears",
      "response": "Use the operator's official follow-up route and retain original submission details."
    },
    {
      "title": "Lift works intermittently",
      "response": "Report the observed condition and time without claiming a permanent outage."
    }
  ],
  "sourceHints": [
    "Indian Railways: https://indianrailways.gov.in/",
    "RailMadad passenger grievance portal: https://railmadad.indianrailways.gov.in/"
  ],
  "workflow": {
    "heading": "Prepare a safe enquiry record",
    "description": "This session-only worksheet does not contact an authority or submit a request. Do not enter sensitive identifiers.",
    "fields": [
      {
        "name": "operator",
        "label": "Rail / metro operator",
        "type": "select",
        "required": true,
        "options": [
          "Indian Railways",
          "Metro rail",
          "Other public rail operator"
        ]
      },
      {
        "name": "station",
        "label": "Station name",
        "type": "text",
        "required": true
      },
      {
        "name": "location",
        "label": "Lift location / identifier (optional)",
        "type": "text",
        "required": false
      },
      {
        "name": "condition",
        "label": "Observed condition",
        "type": "select",
        "required": true,
        "options": [
          "Not working",
          "Intermittent operation",
          "Door / access problem",
          "Status unclear"
        ]
      },
      {
        "name": "date",
        "label": "Date observed",
        "type": "date",
        "required": true
      }
    ],
    "nextSteps": [
      "Do not enter a passenger's medical details or private travel information.",
      "Ask station staff for a safe accessible alternative while the issue is unresolved.",
      "Use the complaint reference for follow-up; this guide does not submit a report."
    ]
  }
};
