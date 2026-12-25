export default {
  "id": "land-acquisition-preliminary-notice-objection",
  "title": "Government Land Acquisition Preliminary Notification and Objection Guide",
  "summary": "Understand how to locate a preliminary land-acquisition notice, identify the affected parcel and prepare a timely representation through the competent authority.",
  "focus": "Understand how to locate a preliminary land-acquisition notice, identify the affected parcel and prepare a timely representation through the competent authority.",
  "jurisdictionNote": "Land acquisition procedure depends on the applicable Central or State law, project type, notification and competent authority. Confirm the governing statute and current notice for the exact parcel.",
  "steps": [
    {
      "title": "Identify the project, issuing department and competent acquisition authority named in the notice.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "Locate the preliminary notification in the Official Gazette or the authority's verified publication channel.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Compare village, survey or khasra number, parcel description and map references with available records.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Read the notice for the objection or hearing process, permitted grounds and submission deadline.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "Prepare a factual representation with supporting records; do not send original documents unless expressly required.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "Submit through the notified channel and preserve the dated acknowledgement and hearing communication.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record notification number, date and issuing authority",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Confirm village, survey or khasra details against the notice",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Check applicable statute and objection deadline",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Identify authorised submission office and permitted format",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Prepare copies of relevant land records and factual grounds",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save representation and acknowledgement",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Parcel particulars appear incorrect",
      "response": "Compare the notification with current revenue records and raise the discrepancy through the procedure stated in the notice."
    },
    {
      "title": "Objection deadline is unclear",
      "response": "Check the full notification and applicable rules; obtain written clarification from the competent authority promptly."
    },
    {
      "title": "An intermediary promises to stop acquisition for a fee",
      "response": "Do not pay for a guarantee. Verify the official process and seek qualified legal advice where rights are disputed."
    }
  ],
  "sourceHints": [
    "Use the State Revenue / Land Acquisition Department and district collectorate website for the notified project and competent authority.",
    "Check the applicable Act, rules and Official Gazette publication from an official government source."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district / village",
        "type": "text",
        "required": true
      },
      {
        "name": "notification",
        "label": "Notification number or date",
        "type": "text",
        "required": false
      },
      {
        "name": "parcel",
        "label": "Survey / khasra reference (avoid full personal IDs)",
        "type": "text",
        "required": true
      },
      {
        "name": "stage",
        "label": "Notice stage",
        "type": "select",
        "required": true,
        "options": [
          "Preliminary notice",
          "Objection / hearing stage",
          "Further declaration",
          "Unsure"
        ]
      },
      {
        "name": "deadline",
        "label": "Deadline stated in notice",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Obtain the complete official notification and verify the parcel description.",
      "Follow only the objection or hearing procedure and deadline stated by the competent authority.",
      "Keep a copy of the representation and acknowledgement; obtain qualified advice for a title or compensation dispute."
    ]
  }
};
