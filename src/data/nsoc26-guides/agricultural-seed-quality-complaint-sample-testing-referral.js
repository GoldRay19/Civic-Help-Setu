export default {
  "id": "agricultural-seed-quality-complaint-sample-testing-referral",
  "title": "Agricultural Input Seed-Quality Complaint and Sample-Testing Referral Guide",
  "summary": "Guided complaint pathway for suspected defective seeds, fertilizers, or pesticides covering purchase proof, batch ambiguity, multi-seller supply chains, safe evidence capture, state-specific inspection routing, authoritative timelines, and official remedies.",
  "focus": "Purchase proof, batch traceability, multi-seller chain checks, privacy-safe evidence capture, state-specific inspector routing, and official remedies with source-backed timelines.",
  "jurisdictionNote": "Seed, fertilizer, and pesticide quality control, dealer licensing, sampling, and complaint handling follow applicable Central law (Seeds Act 1966, Seeds (Control) Order 1983, Fertiliser (Control) Order 1985, Insecticides Act 1968, Consumer Protection Act 2019) and State Agriculture Department procedures. Only the prescribed authority can draw statutory samples or confirm official lab results and state-specific timelines.",
  "pageComponent": "SeedQualityComplaintInspectionGuide",
  "steps": [
    {
      "title": "Preserve the original packet, tag, seal, remaining stock, and purchase proof without tampering.",
      "detail": "Do not mix different bags or lots, open sealed remaining stock, or discard faded labels. If an invoice was missing or refused, note approximate purchase dates, seller location, and non-sensitive payment proof details."
    },
    {
      "title": "Record crop or product, brand, variety, lot/batch number, manufacturer, and each seller separately.",
      "detail": "If inputs came from multiple sellers or packets and invoices show conflicting batch numbers, log each entry independently without guessing or merging identifiers."
    },
    {
      "title": "Document field location, sowing or application conditions, and dated symptoms safely.",
      "detail": "Use PPE before inspecting or handling suspected pesticides, avoid trespassing into dealer godowns, and omit Aadhaar, bank, UPI, mobile numbers, or identifiable bystanders from shared records."
    },
    {
      "title": "Route the complaint to the competent State Inspector (Seed, Fertiliser, or Insecticide) for your district.",
      "detail": "Use the State Agriculture Department quality-control route to verify the authorised officer and notified testing laboratory before paying for private tests."
    },
    {
      "title": "Request official inspection, statutory sampling, sealing receipt, and laboratory reference.",
      "detail": "Confirm whether statutory sampling applies and ask about current official deadlines, since state-level filing and inspection windows vary by jurisdiction."
    },
    {
      "title": "Track statutory inspection separately from consumer compensation or administrative escalation.",
      "detail": "Regulatory inspection addresses quality enforcement and prosecution; use National Consumer Helpline (1915) or Consumer Commissions (e-Jagriti) separately for refund or crop-loss compensation claims."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Preserve original seed packet, bag, tag, seal, and remaining unused input safely",
      "detail": "Store away from heat, moisture, and children/livestock. Keep each lot physically separated so batches are not cross-contaminated."
    },
    {
      "id": "task-2",
      "label": "Record purchase proof or document why an invoice is missing or refused",
      "detail": "Note purchase date, quantity, rate, seller licence display (Form B / Form A2), and redacted payment reference without exposing full bank, UPI, or Aadhaar details."
    },
    {
      "id": "task-3",
      "label": "Log packet vs. invoice batch/lot numbers separately for every seller",
      "detail": "Do not guess smudged characters or overwrite conflicting batch numbers; record exact ambiguity so the inspector documents it."
    },
    {
      "id": "task-4",
      "label": "Capture dated field observations and clear label photos safely",
      "detail": "Do not enter unsafe areas, open damaged pesticide containers without protective equipment, or include identifiable faces, vehicle plates, or personal IDs."
    },
    {
      "id": "task-5",
      "label": "Contact the authorised State Seed, Fertiliser, or Insecticide Inspector promptly",
      "detail": "Ask about statutory sampling (e.g., three-part sealed sample procedure) and confirm current state-specific procedures before accepting any private lab test."
    },
    {
      "id": "task-6",
      "label": "Retain sample memo/receipt, laboratory reference, and complaint acknowledgement",
      "detail": "Record reference numbers securely (masked in shared drafts) and track enforcement results separately from any consumer compensation claim."
    }
  ],
  "scenarios": [
    {
      "title": "Germination appears poor or crop is off-type",
      "response": "Preserve original packet, tag, remaining unused seed, and dated field photos. Contact the State Seed Inspector promptly while the seed lot and crop stage remain verifiable."
    },
    {
      "title": "Invoice is missing or dealer refused a bill",
      "response": "Proceed with preparing the complaint: document date/time window, seller name/shop location, displayed licence details, witness notes, and masked payment evidence. Note refusal to issue a receipt (for fertilizers, Form M cash/credit memo is mandatory under FCO 1985 Cl. 5)."
    },
    {
      "title": "Inputs were bought from multiple sellers",
      "response": "Do not combine evidence or blame one seller without proof. Keep separate lot records, purchase proofs, and storage for each seller so the inspector can trace the full supply chain and manufacturer certificate of source."
    },
    {
      "title": "Seed lot, batch number, or tag is missing or conflicting",
      "response": "Record packet and invoice identifiers side by side without guessing smudged digits. Keep unlabelled packets separate and request the inspector to document the exact ambiguity during official sampling."
    },
    {
      "title": "A private lab offers a quick test",
      "response": "Ask the State Agriculture Department whether private results are admissible; private unsealed tests generally do not replace statutory sampling drawn by an authorised inspector under the relevant Act or Order."
    }
  ],
  "sourceHints": [
    "Seeds Act, 1966 & Seeds (Control) Order, 1983 — official text on India Code (https://www.indiacode.nic.in/).",
    "SATHI Seed Traceability Portal (https://seedtrace.gov.in/) for lot/tag traceability and dealer licence information.",
    "DA&FW quality control & FCO 1985 guidance (https://www.da.gov.in/) and State Agriculture Department portals.",
    "Consumer Commissions e-Filing via e-Jagriti (https://e-jagriti.gov.in/), National Consumer Helpline 1915, and CPGRAMS (https://pgportal.gov.in/)."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This workspace runs in the current page session only; it does not submit an application, complaint, or payment.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "select",
        "required": true
      },
      {
        "name": "inputType",
        "label": "Agricultural input type",
        "type": "select",
        "required": true,
        "options": [
          "Seeds",
          "Fertilizers",
          "Pesticides / Insecticides"
        ]
      },
      {
        "name": "invoiceStatus",
        "label": "Purchase invoice status",
        "type": "select",
        "required": true,
        "options": [
          "Available",
          "Partial / faded",
          "Missing",
          "Dealer refused receipt"
        ]
      },
      {
        "name": "batchStatus",
        "label": "Batch / lot detail clarity",
        "type": "select",
        "required": true,
        "options": [
          "Clear & matches invoice",
          "Partially legible / faded",
          "Missing tag / lot number",
          "Conflicting across packet & bill",
          "Mixed packets in same plot"
        ]
      },
      {
        "name": "sellers",
        "label": "Seller and supply-chain records",
        "type": "text",
        "required": true
      },
      {
        "name": "crop",
        "label": "Crop / product and variety",
        "type": "text",
        "required": true
      }
    ],
    "nextSteps": [
      "Preserve original packets, tags, seals, and remaining unused stock separately by lot and seller.",
      "Contact the authorised State Seed, Fertiliser, or Insecticide Inspector promptly to confirm official sampling.",
      "Keep enforcement references separate from consumer compensation filings and redact personal identifiers before sharing."
    ]
  },
  "workspaceConfig": {
    "inputTypes": ["seeds", "fertilizers", "pesticides"],
    "defaultStateCode": "ALL"
  }
};
