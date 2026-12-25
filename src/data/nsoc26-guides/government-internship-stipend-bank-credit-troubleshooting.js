export default {
  "id": "government-internship-stipend-bank-credit-troubleshooting",
  "title": "Student Government Internship Stipend Bank Credit Troubleshooting Checklist",
  "summary": "Prepare a stipend-delay enquiry by identifying programme, payment stage and responsible office without collecting bank credentials.",
  "focus": "Prepare a stipend-delay enquiry by identifying programme, payment stage and responsible office without collecting bank credentials.",
  "jurisdictionNote": "Stipends may be processed by a ministry, department, institution or host organisation; payment stages differ by programme and cohort.",
  "steps": [
    {
      "title": "Identify programme, cohort, host and official stipend terms.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Check attendance and approval conditions.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Determine last confirmed stage: approval, initiation or bank posting.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Contact programme or host office first.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "If released, enquire with bank through official support only.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    },
    {
      "title": "Keep acknowledgement and non-sensitive reference.",
      "detail": "Check the current instructions published by the responsible authority. Procedures and available channels can differ by jurisdiction; do not rely on an unverified contact or service promise."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record programme and cohort",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-2",
      "label": "Check stipend and attendance conditions",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-3",
      "label": "Identify last confirmed payment stage",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-4",
      "label": "Find official programme contact",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-5",
      "label": "Keep full bank details and credentials private",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    },
    {
      "id": "task-6",
      "label": "Save acknowledgement and follow-up date",
      "detail": "Confirm this item against current official instructions and keep only the minimum information needed for the enquiry."
    }
  ],
  "scenarios": [
    {
      "title": "Attendance is not approved",
      "response": "Ask the supervisor or coordinator which approval remains pending."
    },
    {
      "title": "Programme says payment was initiated",
      "response": "Request a non-sensitive reference and check with the bank officially."
    },
    {
      "title": "Caller asks for OTP or PIN",
      "response": "Do not share it; contact the programme and bank through independently verified details."
    }
  ],
  "sourceHints": [
    "Use programme portal or responsible ministry website.",
    "Use the host institution's official internship office contact."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details needed to organise the next step. This form runs in the current page session; it does not submit a complaint, application or payment.",
    "fields": [
      {
        "name": "programme",
        "label": "Internship programme / department",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "cohort",
        "label": "Cohort or period",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "stage",
        "label": "Last confirmed payment stage",
        "type": "select",
        "required": true,
        "options": [
          "Attendance pending",
          " Attendance approved",
          " Claim approved",
          " Payment initiated",
          " Bank posting pending",
          " Unknown"
        ],
        "placeholder": ""
      },
      {
        "name": "contact",
        "label": "Official programme contact or portal",
        "type": "text",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm stipend conditions and last approved stage.",
      "Ask programme office for official status and a non-sensitive reference.",
      "If released, follow up with bank through official support."
    ]
  }
};
