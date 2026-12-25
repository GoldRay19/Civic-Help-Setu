export default {
  "id": "historical-birth-death-register-archive-search",
  "title": "Historical Birth and Death Register Archive Search Request Guide",
  "summary": "Prepare an archive search request for an old birth or death register entry when the record is not available through the current certificate portal.",
  "focus": "Prepare an archive search request for an old birth or death register entry when the record is not available through the current certificate portal.",
  "jurisdictionNote": "Civil registration archives are administered by local registrars and State / UT authorities. Older records may be held by municipal, panchayat, district or archival offices, subject to preservation schedules and access rules.",
  "steps": [
    {
      "title": "Identify the event type, approximate year and place of occurrence as accurately as possible.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "Determine which registrar had jurisdiction for that locality and period; boundaries may have changed.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Check whether the current civil-registration portal supports older records or an archive-search request.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Ask the registrar which minimum particulars and proof of purpose are required for a manual search.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "If the registrar confirms transfer or non-availability, ask which district record room or public archive holds the relevant registers.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "Request a written search outcome and follow the official procedure for a certified extract or non-availability record.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record event type, approximate year and historical locality",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Check changes in municipal / panchayat boundaries",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Identify registrar for the relevant period",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Confirm archive-search requirements and any official fee",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Prepare only particulars the office requires",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save search acknowledgement and written outcome",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Online portal has no older year",
      "response": "Ask the registrar whether bound registers or transferred archives can be searched manually."
    },
    {
      "title": "Local authority has changed since the event",
      "response": "Ask the current registrar which predecessor body or district repository holds the historical register."
    },
    {
      "title": "No entry is located",
      "response": "Request the authority's written search result and ask which lawful next procedure applies; a missing entry alone does not prove the event did not occur."
    }
  ],
  "sourceHints": [
    "Use the local municipal corporation, municipality, gram panchayat or State civil-registration department website.",
    "Check the State Archives / district record room only after confirming the likely record-holding office."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "Historical locality / district",
        "type": "text",
        "required": true
      },
      {
        "name": "event",
        "label": "Record requested",
        "type": "select",
        "required": true,
        "options": [
          "Birth register",
          "Death register"
        ]
      },
      {
        "name": "year",
        "label": "Approximate event year",
        "type": "text",
        "required": true
      },
      {
        "name": "office",
        "label": "Registrar / archive contacted",
        "type": "text",
        "required": false
      },
      {
        "name": "status",
        "label": "Search status",
        "type": "select",
        "required": true,
        "options": [
          "Not started",
          "Portal search unavailable",
          "Manual search requested",
          "Record located",
          "No entry located",
          "Unsure"
        ]
      }
    ],
    "nextSteps": [
      "Confirm the registrar and record-holding office for the historical period.",
      "Submit only the particulars required by the official archive-search procedure.",
      "Keep the written search result and use the authority's certified-copy process if an entry is found."
    ]
  }
};
