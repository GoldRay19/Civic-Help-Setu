export default {
  "id": "disability-public-bus-boarding-assistance-request",
  "title": "Disability Public Bus Boarding Assistance Request Guide",
  "summary": "Explain how to request boarding assistance or report an inaccessible stop through the responsible transport operator.",
  "focus": "Explain how to request boarding assistance or report an inaccessible stop through the responsible transport operator.",
  "jurisdictionNote": "Arrangements vary by State corporation, city operator, route, depot and vehicle; do not assume a service is guaranteed.",
  "steps": [
    {
      "title": "Identify operator, route, stop and intended journey date.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Choose assistance request or inaccessible-stop complaint.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check official accessibility and passenger-assistance instructions.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Contact the published operator channel in advance if advised.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Describe stop barriers without unnecessary medical information.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Keep acknowledgement and use official escalation.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify operator, route and stop",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Choose assistance or accessibility complaint",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Check official accessibility policy",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Confirm advance-notice requirement",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Describe barrier without medical detail",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save acknowledgement and response",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Passenger needs boarding help",
      "response": "Use the operator's published channel and confirm what can be arranged for the route."
    },
    {
      "title": "Stop has no safe access",
      "response": "Report the stop and barrier to the agency responsible for its infrastructure."
    },
    {
      "title": "Operator and stop authority differ",
      "response": "Contact the operator for journey help and the local road authority for stop infrastructure."
    }
  ],
  "sourceHints": [
    "Use the State transport corporation or city operator's official website.",
    "Verify whether municipality or road agency owns stop infrastructure."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "operator",
        "label": "Bus operator / authority",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "route",
        "label": "Route number or name",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "stop",
        "label": "Stop name / landmark",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "requestType",
        "label": "Support type",
        "type": "select",
        "required": true,
        "options": [
          "Boarding assistance",
          " Alighting assistance",
          " Inaccessible stop report",
          " Information enquiry"
        ],
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Choose the correct route for assistance versus infrastructure complaint.",
      "Share only necessary journey information.",
      "Confirm arrangements directly with the operator."
    ]
  }
};
