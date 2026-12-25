export default {
  "id": "polytechnic-lateral-entry-application",
  "title": "Student Public Polytechnic Lateral Entry Application Checklist",
  "summary": "Organise lateral-entry eligibility checks, application documents, counselling stages and official notice verification.",
  "focus": "Distinguishes diploma-to-degree lateral entry from admission into a diploma's later semester; eligibility and seat rules depend on the State, board and current admission brochure.",
  "jurisdictionNote": "Lateral-entry routes, qualifying credentials, subject requirements, entrance tests, reservations, counselling and deadlines vary by State and institution. The current admission brochure is controlling.",
  "steps": [
    {
      "title": "Identify whether the target is diploma lateral entry or degree lateral entry.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Find the State technical education board or counselling authority's current brochure.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Check the accepted qualification, subject combination and minimum marks.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Verify entrance-test, registration, document and counselling requirements.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Prepare original certificates and required copies in the prescribed format.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    },
    {
      "title": "Track choice filling, allotment, fee payment and reporting instructions.",
      "detail": "Use the responsible authority's current official instructions; procedures may differ by location."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Confirm target programme and entry year",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-2",
      "label": "Read current official admission brochure",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-3",
      "label": "Verify qualification and subject criteria",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-4",
      "label": "Check entrance test and registration schedule",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-5",
      "label": "Prepare marksheets, certificate and category documents if applicable",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    },
    {
      "id": "task-6",
      "label": "Track counselling, allotment and institute reporting",
      "detail": "Confirm this item using the current official instructions and retain only the minimum evidence needed."
    }
  ],
  "scenarios": [
    {
      "title": "Qualification name differs from brochure wording",
      "response": "Ask the counselling authority for written equivalence clarification before applying."
    },
    {
      "title": "Portal shows a missing document",
      "response": "Check accepted formats, file size and whether the document is required at registration or later verification."
    },
    {
      "title": "Seat allotment is received",
      "response": "Follow the official fee-payment and reporting deadline exactly; do not rely on unofficial messages."
    }
  ],
  "sourceHints": [
    "All India Council for Technical Education: https://www.aicte-india.org/",
    "Use the relevant State Directorate of Technical Education, admission portal and official institution prospectus."
  ],
  "workflow": {
    "heading": "Build a safe preparation record",
    "description": "Complete the details you know. This stays in the current page session; it does not contact an authority or submit an application.",
    "fields": [
      {
        "name": "state",
        "label": "State / counselling authority",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "entryRoute",
        "label": "Lateral-entry route",
        "type": "select",
        "required": true,
        "options": [
          "Diploma to second-year degree",
          "Later semester of diploma",
          "Other / not sure"
        ],
        "placeholder": ""
      },
      {
        "name": "qualification",
        "label": "Current qualification",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "admissionYear",
        "label": "Admission year",
        "type": "number",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "noticeUrl",
        "label": "Official admission brochure URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official source URL"
      }
    ],
    "nextSteps": [
      "Confirm the exact programme and lateral-entry route before interpreting eligibility.",
      "Use the current admission year brochure, not a previous year's screenshot.",
      "Do not upload certificates or identity numbers into this preparation tool."
    ]
  }
};
