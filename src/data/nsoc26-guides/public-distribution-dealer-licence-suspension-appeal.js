export default {
  "id": "public-distribution-dealer-licence-suspension-appeal",
  "title": "Public Distribution Dealer Licence Suspension and Appeal Procedure Guide",
  "summary": "Identify the order, licensing authority, stated grounds and notified appeal route when a fair-price-shop dealer licence is suspended.",
  "focus": "Identify the order, licensing authority, stated grounds and notified appeal route when a fair-price-shop dealer licence is suspended.",
  "jurisdictionNote": "Fair-price-shop licensing and appeal procedures are governed by State / UT control orders, licence conditions and delegated authorities. The applicable order and current rules determine the forum and limitation period.",
  "steps": [
    {
      "title": "Obtain and read the complete written suspension order, including date, reasons, cited rule and issuing officer.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "Identify the licence number, shop code and State / UT control order governing the licence.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Check whether the order is interim, final or linked to an inspection, show-cause notice or inquiry.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Locate the appeal or review provision, competent appellate authority, prescribed form and filing deadline.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "Organise a dated response with relevant stock, distribution, inspection and communication records; preserve originals.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "File only through the notified channel and obtain a stamped or electronic acknowledgement; comply with interim directions.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Keep complete copy of suspension / show-cause order",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Identify applicable State control order and licence conditions",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Confirm appellate authority and filing deadline",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Organise dated records relevant to stated grounds",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Check prescribed format, supporting copies and service method",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save filing acknowledgement and subsequent directions",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Only an oral suspension is communicated",
      "response": "Ask the licensing authority for the written order and the rule relied upon; record the communication factually."
    },
    {
      "title": "Deadline is close or unclear",
      "response": "Check the order and current State rules immediately and seek qualified legal advice; do not assume extra time."
    },
    {
      "title": "Inspection record contains an error",
      "response": "Identify the exact entry and support the correction with dated records through the notified response process."
    }
  ],
  "sourceHints": [
    "Use the State / UT Food and Civil Supplies Department and its official fair-price-shop licensing control order.",
    "Check the suspension order itself for the named appellate authority, form and limitation period."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true
      },
      {
        "name": "orderDate",
        "label": "Suspension / notice date",
        "type": "date",
        "required": true
      },
      {
        "name": "orderType",
        "label": "Order type",
        "type": "select",
        "required": true,
        "options": [
          "Show-cause notice",
          "Interim suspension",
          "Final suspension / cancellation",
          "Unsure"
        ]
      },
      {
        "name": "authority",
        "label": "Issuing / appellate authority",
        "type": "text",
        "required": false
      },
      {
        "name": "deadline",
        "label": "Appeal deadline stated in order",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Read the complete order and identify the exact legal provision and authority.",
      "Confirm the appeal forum, form and deadline from current official rules.",
      "Prepare a factual, indexed response and obtain proof of filing; consult a qualified lawyer for contested proceedings."
    ]
  }
};
