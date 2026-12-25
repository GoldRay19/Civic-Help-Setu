export default {
  "id": "government-clinic-medicine-availability-enquiry",
  "title": "Public Government Clinic Medicine Availability Enquiry Guide",
  "summary": "Prepare an enquiry about medicine stock at a government clinic or public health facility without relying on unverified availability claims.",
  "focus": "Distinguishes facility stock enquiry, formulary or essential-medicine list, prescription availability and supply complaint. It is not a live inventory feed or medical advice.",
  "jurisdictionNote": "Medicine procurement, facility stock, free-medicine schemes and clinic responsibilities differ by State, district, facility and programme. Confirm availability with the facility or official health department; stock can change quickly.",
  "steps": [
    {
      "title": "Identify the government clinic or facility and its managing health authority.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Check the State's official free-medicine or essential-medicine programme information.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Ask the facility pharmacy or designated enquiry desk about current stock and alternatives.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Confirm whether the medicine name, strength and dosage form match the prescription.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "If unavailable, ask about an authorised referral or replenishment enquiry.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Use the official facility grievance route for unresolved supply issues.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record facility name and public contact route",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Check official State health programme information",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Use medicine name and strength from the prescription",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Confirm stock directly with the facility",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Ask about authorised alternatives with a clinician",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Record enquiry date and response",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Medicine is listed online but unavailable",
      "response": "Treat online lists as programme information, not live stock; confirm at the facility."
    },
    {
      "title": "A different strength or brand is offered",
      "response": "Ask the prescribing clinician or pharmacist to confirm suitability; do not self-substitute."
    },
    {
      "title": "Repeated stock-outs occur",
      "response": "Record dates and facility responses and use the official health department grievance route."
    }
  ],
  "sourceHints": [
    "Ministry of Health and Family Welfare: https://mohfw.gov.in/",
    "Use the State Health Department and facility's official contact channel for current stock enquiries."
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
        "name": "facility",
        "label": "Government clinic / facility name",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "medicine",
        "label": "Medicine name as written on prescription",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "strength",
        "label": "Strength / dosage form (optional)",
        "type": "text",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "enquiryDate",
        "label": "Date of enquiry",
        "type": "date",
        "required": true,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Do not enter patient names, diagnoses, prescription images or personal health identifiers.",
      "A stock enquiry is not a substitute for clinical advice.",
      "Confirm medicine suitability with a qualified clinician or pharmacist."
    ]
  }
};
