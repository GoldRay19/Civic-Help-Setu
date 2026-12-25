export default {
  "id": "fertilizer-quality-dealer-bill-stock-refusal-complaint",
  "title": "Fertilizer Quality, Dealer Bill and Stock-Refusal Complaint Preparation Tool",
  "summary": "Prepare a factual fertilizer purchase or stock-refusal complaint with bill details, batch information and the correct agriculture department channel.",
  "focus": "Prepare a factual fertilizer purchase or stock-refusal complaint with bill details, batch information and the correct agriculture department channel.",
  "jurisdictionNote": "Fertilizer sale, quality control, sampling, dealer licensing and complaint channels are administered under applicable Central rules and State agriculture enforcement arrangements. Sampling must be performed only by authorised personnel under the prescribed procedure.",
  "steps": [
    {
      "title": "Identify the State, dealer location, product name, grade, manufacturer and batch details shown on the sealed bag or bill.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "For a purchase, preserve the original invoice and packaging; do not open, mix, alter or independently sample a product suspected to be defective.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Record the exact concern: suspected quality issue, missing bill, price mismatch, refusal to sell or unavailable stock.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Check the State Agriculture Department's fertiliser inspector, quality-control or dealer grievance contact.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "Ask the authority how an official sample, inspection or stock verification can be requested; do not send a self-collected sample as an official test.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "Submit a dated factual complaint with permitted supporting copies and retain the acknowledgement and inspection reference.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record product name, grade, manufacturer and batch / lot",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Preserve invoice and original packaging where applicable",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Describe issue and date without altering evidence",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Identify State fertiliser control / inspection authority",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Request authorised sampling or inspection instructions",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save complaint acknowledgement and follow-up reference",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Product appears damaged or inconsistent",
      "response": "Keep packaging and bill intact and request official inspection or sampling instructions."
    },
    {
      "title": "Dealer refuses to issue a bill",
      "response": "Record date, shop and product details and contact the State agriculture / licensing authority."
    },
    {
      "title": "Dealer refuses to sell available stock",
      "response": "Ask the authority to verify stock position and applicable sale conditions; do not rely on an unofficial promise of allocation."
    }
  ],
  "sourceHints": [
    "Use the State Agriculture Department's fertiliser quality-control / enforcement wing and official dealer grievance channel.",
    "Check the Fertiliser (Control) Order and current official State instructions; authorised officials control sampling."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "name": "state",
        "label": "State / district",
        "type": "text",
        "required": true
      },
      {
        "name": "product",
        "label": "Fertilizer name / grade",
        "type": "text",
        "required": true
      },
      {
        "name": "issue",
        "label": "Complaint type",
        "type": "select",
        "required": true,
        "options": [
          "Suspected quality issue",
          "Bill not issued",
          "Price / invoice mismatch",
          "Stock refusal",
          "Other"
        ]
      },
      {
        "name": "batch",
        "label": "Batch / lot reference printed on pack",
        "type": "text",
        "required": false
      },
      {
        "name": "incidentDate",
        "label": "Incident date",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Preserve the invoice and packaging; do not independently sample or alter the product.",
      "Contact the State agriculture enforcement authority and request the prescribed inspection route.",
      "Submit factual details and keep the acknowledgement and official sample / inspection reference."
    ]
  }
};
