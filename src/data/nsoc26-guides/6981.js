export default {
  "id": "6981",
  "title": "[NSOC26][level2][feature] Municipal Waste Collection Missed Pickup Reporting",
  "summary": "Help households or community representatives prepare a missed-waste-pickup report by identifying the responsible municipal collection service, service day and official complaint route.",
  "focus": "Collection schedules, contractor zones, waste categories and complaint channels vary by ward and local body. A report does not create a collection dispatch or guarantee same-day pickup.",
  "jurisdictionNote": "Confirm the municipal body, ward, collection contractor and waste stream. Door-to-door, bulk, construction, biomedical and hazardous waste may have different authorised channels.",
  "steps": [
    {
      "title": "Identify the service area and authority",
      "detail": "Identify the municipal body, ward or service zone and the waste stream involved (regular household, segregated dry/wet, bulk, construction or another category)."
    },
    {
      "title": "Check the official schedule or asset record",
      "detail": "Check the local body's current official collection schedule or ward notice. Record the service date and location where pickup was missed."
    },
    {
      "title": "Classify the issue correctly",
      "detail": "Confirm whether the location is served by municipal staff, an authorised contractor, a housing society arrangement or a separate special-waste service."
    },
    {
      "title": "Prepare a privacy-safe report",
      "detail": "Prepare a factual report with the missed service date, public location and waste category. Avoid publishing household names, phone numbers or images of identifiable people."
    },
    {
      "title": "Submit through the local authority",
      "detail": "Submit through the municipal body's official app, portal, helpline or ward office and retain the complaint acknowledgement privately."
    },
    {
      "title": "Follow up and verify the outcome",
      "detail": "If collection is repeatedly missed, use the published escalation route and ask for the ward/contractor status. Do not place hazardous, biomedical or construction waste in ordinary household collection based on this guide."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Municipal body and ward/service zone identified",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-2",
      "label": "Waste stream/category identified correctly",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-3",
      "label": "Current collection schedule checked",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-4",
      "label": "Missed date and public location recorded",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-5",
      "label": "Special-waste rules checked where relevant",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-6",
      "label": "Official complaint channel confirmed",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-7",
      "label": "Complaint acknowledgement retained privately",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    },
    {
      "id": "check-8",
      "label": "Repeated-miss escalation route identified",
      "detail": "Confirm the local authority's current instructions; do not expose private household or bystander information."
    }
  ],
  "scenarios": [
    {
      "title": "Pickup was missed on a public holiday or route change day",
      "response": "Check the current ward notice and revised schedule before reporting. Do not assume the usual collection day applied."
    },
    {
      "title": "Waste is bulk, construction or hazardous",
      "response": "Use the local body's authorised special-waste channel. Do not leave hazardous or biomedical waste for ordinary door-to-door collection."
    },
    {
      "title": "Complaint receives no response",
      "response": "Follow up with the ward sanitation office or official grievance channel using the private complaint reference and dates of missed service."
    }
  ],
  "sourceHints": [
    "Swachh Bharat Mission (Urban): https://mohua.gov.in/ — official urban sanitation programme information; local collection schedules remain with the urban local body.",
    "Swachhata platform: https://swachhatahiseva.com/ — campaign information; verify the current local complaint channel with the municipal authority.",
    "Municipal corporation / urban local body official website — primary source for ward schedules, contractor zones and missed-pickup grievance procedures."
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
        "name": "city",
        "label": "City / urban local body",
        "type": "text",
        "required": true,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "ward",
        "label": "Ward / service zone",
        "type": "text",
        "required": true,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "wasteType",
        "label": "Waste category",
        "type": "select",
        "required": true,
        "options": [
          "Wet / organic household waste",
          "Dry / recyclable household waste",
          "Mixed household waste",
          "Bulk waste",
          "Construction and demolition",
          "Hazardous / biomedical (special channel)"
        ],
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "missedDate",
        "label": "Date of missed pickup",
        "type": "date",
        "required": true
      },
      {
        "name": "scheduleSource",
        "label": "Official schedule URL or notice reference",
        "type": "text",
        "required": false,
        "placeholder": "Enter public-location and non-sensitive details only"
      },
      {
        "name": "status",
        "label": "Complaint status",
        "type": "select",
        "required": true,
        "options": [
          "Not submitted",
          "Submitted",
          "Acknowledged",
          "Assigned",
          "Pickup completed",
          "Repeatedly missed",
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
