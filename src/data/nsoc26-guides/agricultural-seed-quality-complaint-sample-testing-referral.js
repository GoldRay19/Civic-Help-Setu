export default {
  "id": "agricultural-seed-quality-complaint-sample-testing-referral",
  "title": "Agricultural Input Seed-Quality Complaint and Sample-Testing Referral Guide",
  "summary": "Prepare a seed-quality complaint and identify the authorised seed inspector or notified laboratory route for an official investigation.",
  "focus": "Prepare a seed-quality complaint and identify the authorised seed inspector or notified laboratory route for an official investigation.",
  "jurisdictionNote": "Seed certification, dealer licensing, seed standards, sampling and complaint handling follow applicable Central law and State agriculture department procedures. Only the prescribed authority can confirm the official sample and referral process.",
  "steps": [
    {
      "title": "Preserve the seed packet, tag, invoice and remaining seed in their original condition where possible.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "Record crop, variety, lot number, producer, dealer, purchase date and sowing date from available records.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Document field location, sowing conditions and observed symptoms with dated notes and photographs, without disturbing samples.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Contact the State Seed Inspector, agriculture quality-control office or notified seed-testing authority promptly.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "Ask the authorised officer about inspection, sampling, sealing, laboratory referral and any time-sensitive procedure.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "Submit a factual complaint with permitted copies and keep the inspection / sample receipt and laboratory reference.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Keep seed packet, tag and purchase invoice",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Record variety, lot number, producer and dealer",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Note sowing date, crop and field location",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Prepare dated observations and relevant photos",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Contact authorised seed inspector for official sampling",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save sample receipt, lab reference and complaint acknowledgement",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Germination appears poor",
      "response": "Preserve packet and field records and ask the seed inspector about the official complaint and sampling process."
    },
    {
      "title": "Seed lot or tag is missing",
      "response": "Record exactly what is unavailable and provide the invoice or dealer details to the authority."
    },
    {
      "title": "A private lab offers a test",
      "response": "Ask the State authority whether that laboratory and sampling method are accepted for the official complaint; private results may not replace statutory sampling."
    }
  ],
  "sourceHints": [
    "Use the State Agriculture Department's Seed Inspector / seed quality-control contacts.",
    "Check the Seeds Act, applicable rules and State-notified seed-testing laboratory list through official sources."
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
        "name": "crop",
        "label": "Crop and variety",
        "type": "text",
        "required": true
      },
      {
        "name": "lot",
        "label": "Seed lot / tag reference",
        "type": "text",
        "required": false
      },
      {
        "name": "sowingDate",
        "label": "Sowing date",
        "type": "date",
        "required": false
      },
      {
        "name": "issue",
        "label": "Observed concern",
        "type": "select",
        "required": true,
        "options": [
          "Poor germination",
          "Variety / label mismatch",
          "Suspected admixture",
          "Dealer / bill issue",
          "Other"
        ]
      }
    ],
    "nextSteps": [
      "Preserve the original packet, tag and invoice without altering or independently sampling the seed.",
      "Contact the authorised Seed Inspector promptly to confirm the official inspection and sample process.",
      "Keep the sample receipt and follow the notified laboratory and complaint procedure."
    ]
  }
};
