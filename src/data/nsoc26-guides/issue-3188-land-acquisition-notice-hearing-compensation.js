// Named exports for test imports (must come before default export)
export const AUTHORITIES = [
  "State Revenue / Land Acquisition Department",
  "District Collector / Land Acquisition Officer",
  "State Legal Services Authority",
  "Competent Authority under applicable Act"
];

export const CHECKLIST_GROUPS = [
  {
    "heading": "Notice & official rule verification",
    "items": [
      "Verify the official notice number, issuing department, jurisdiction, and effective/deadline dates.",
      "Check whether the matter falls under municipal, district, state, or central authority.",
      "Distinguish official statutory requirements from general informational guidance."
    ]
  },
  {
    "heading": "Document inventory & evidence",
    "items": [
      "Record ownership/interest, crop, structure and livelihood documentation.",
      "Verify records against the notice and applicable statutes.",
      "Keep personal records private and collect only what the authority requires."
    ]
  },
  {
    "heading": "Compensation & offer comparison",
    "items": [
      "Identify statutory compensation components vs. project-specific offers.",
      "Compare any offer against the applicable Act and Section.",
      "Seek qualified advice for a compensation dispute."
    ]
  },
  {
    "heading": "Objection submission & chronology",
    "items": [
      "Submit objection/representation before the stated deadline.",
      "Retain dated acknowledgement and all communication records.",
      "Export a neutral chronology for legal-aid referral."
    ]
  }
];

export const SCENARIOS = [
  {
    "title": "Notice received with unclear deadline or missing statutory section",
    "response": "Verify the full notification and applicable rules; obtain written clarification from the competent authority promptly. Note the reference for follow-up."
  },
  {
    "title": "Multiple interested parties (co-owners, tenants, leaseholders)",
    "response": "Each interested party should document their interest with supporting records. Submit joint or separate representations as permitted by the applicable procedure. Verify whether all interests are reflected in the notice and award."
  },
  {
    "title": "Objection deadline has passed; exploring review or appeal options",
    "response": "Note the date the deadline passed and the reasons. Check the applicable law for review, revision or reference avenues. Seek qualified legal advice promptly."
  },
  {
    "title": "Project-specific offer received that differs from statutory compensation",
    "response": "Compare the offer against the statutory provisions of the applicable Act and Section. Do not accept or reject without qualified review. This navigator does not determine entitlement; verify on official portals or with a qualified advocate."
  }
];

export const CHECKLIST = [
  {
    "id": "task-1",
    "label": "Record notice type, issuing authority, project reference and response deadline",
    "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
  },
  {
    "id": "task-2",
    "label": "Trace the statutory sequence: notification → hearing → objection → award → reference",
    "detail": "Confirm the applicable Act and Section for each step. Note any State rule variants that affect timelines or procedures."
  },
  {
    "id": "task-3",
    "label": "Compile document inventory: ownership/interest, crop, structure, livelihood records",
    "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
  },
  {
    "id": "task-4",
    "label": "Distinguish statutory compensation components from project-specific offers",
    "detail": "Compare any offer against the statutory provisions of the applicable Act and Section. Seek qualified advice for a compensation dispute."
  },
  {
    "id": "task-5",
    "label": "Submit objection/representation before the deadline and retain acknowledgement",
    "detail": "Confirm the notified channel and format. Preserve all communication records."
  },
  {
    "id": "task-6",
    "label": "Export neutral chronology and obtain legal-aid referral",
    "detail": "Generate a fact-based chronological record. Refer to state legal-aid services for qualified advice on rights and options."
  }
];

export const WORKFLOW = {
  "heading": "Prepare a local action plan",
  "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
  "fields": [
    {
      "id": "jurisdiction",
      "name": "jurisdiction",
      "label": "State / district / village",
      "type": "text",
      "required": true
    },
    {
      "id": "noticeType",
      "name": "noticeType",
      "label": "Notice type (e.g., preliminary notification, objection call, preliminary award, further declaration)",
      "type": "select",
      "required": true,
      "options": [
        "Preliminary notice / Section 4/19",
        "Objection / hearing stage",
        "Further declaration",
        "Preliminary award",
        "Reference / Court",
        "Unsure"
      ]
    },
    {
      "id": "projectReference",
      "name": "projectReference",
      "label": "Project reference number or name",
      "type": "text",
      "required": true
    },
    {
      "id": "issuingAuthority",
      "name": "issuingAuthority",
      "label": "Issuing authority",
      "type": "text",
      "required": true
    },
    {
      "id": "deadline",
      "name": "deadline",
      "label": "Response deadline stated in notice",
      "type": "date",
      "required": false
    },
    {
      "id": "parcelReference",
      "name": "parcelReference",
      "label": "Survey / khasra / plot reference (avoid full personal IDs)",
      "type": "text",
      "required": true
    },
    {
      "id": "documentInventory",
      "name": "documentInventory",
      "label": "Document inventory status",
      "type": "select",
      "required": false,
      "options": [
        "Ownership/interest record",
        "Crop record",
        "Structure record",
        "Livelihood record",
        "Other"
      ]
    },
    {
      "id": "compensationOfferNotes",
      "name": "compensationOfferNotes",
      "label": "Notes on any compensation offer received (optional)",
      "type": "textarea",
      "required": false,
      "placeholder": "Describe the offer and cite the statutory section if known"
    }
  ]
};

export const sourceHints = [
  "Use the State Revenue / Land Acquisition Department and district collectorate website for the notified project and competent authority.",
  "Check the applicable Act, rules and Official Gazette publication from an official government source.",
  "For legal-aid referral, consult the State Legal Services Authority (SLSA) portal or district legal services committee."
];

// Default export for journey/metadata
const journey = {
  issue: 3188,
  id: 'issue-3188-land-acquisition-notice-hearing-compensation',
  title: 'Land-Acquisition Notice, Social-Impact Hearing and Compensation-Objection Preparation Workspace',
  summary: 'State-aware process navigator for land-acquisition notices, social-impact hearings, and compensation-objection preparation. Identifies notice type, issuing authority, project reference and response deadline. Explains the sequence of public hearing, objection, award and reference routes with citations. Provides a document inventory for ownership/interest, crop, structure and livelihood records. Distinguishes statutory compensation components from project-specific offers. Offers legal-aid referral and exports a neutral chronology.',
  focus: 'Guide affected families and landholders through the statutory sequence of land-acquisition steps without determining title or compensation entitlement. State-aware: law and deadlines vary by jurisdiction.',
  jurisdictionNote: 'Land acquisition procedure depends on the applicable Central or State law (e.g., RFCTLARR Act, 2013 or sectoral acquisition Acts). Confirm the governing statute and current notice for the exact parcel. This navigator is state-aware but does not determine title or compensation entitlement.',
  steps: [
    {
      "title": "Identify notice type, issuing authority, project reference and response deadline.",
      "detail": "Read the notice header to determine the statutory section (e.g., RFCTLARR Section 4, 6, 11, 19, 20, 21, 22, 23, 24, 31). Confirm the issuing authority (District Collector, Land Acquisition Officer, competent authority). Record the project reference number, project name and affected area. Note the response deadline and submission channel stated in the notice."
    },
    {
      "title": "Track the statutory sequence: preliminary notification → social-impact public hearing → objection window → preliminary award → reference/application.",
      "detail": "The sequence under RFCTLARR, 2013 typically follows: (1) Preliminary notification/u/s14, (2) Social-impact hearing/u/s5, (3) Objection window (typically 30–60 days from notice), (4) Preliminary award/u/s11, (5) Reference to Court/u/s18/31 if objections are filed. Cite the applicable Act and Section for each step. State-specific timelines and procedures may vary."
    },
    {
      "title": "Compile a document inventory: ownership/interest, crop, structure and livelihood records.",
      "detail": "Required documents may include: title deed or khasra/patta extract, land record mutation history, crop assessment records, structure survey/photographs, income/livelihood loss statements, BPL/identity certificates, and any prior acquisition-related correspondence. Certified copies or originals may be required at different stages. Do not submit sensitive personal identifiers (Aadhaar, bank account numbers, passwords) unless expressly required by the authority."
    },
    {
      "title": "Distinguish statutory compensation components from project-specific offers.",
      "detail": "Statutory compensation under the applicable law typically includes: (a) market value of land, (b) incentive/compensatory amount for displacement, (c) loss of standing crops, (d) loss of structures, (e) relocation or rehabilitation assistance, (f) interest from date of acquisition to payment. Project-specific offers may include additional or different terms. Compare any offer against the statutory provisions of the applicable Act and Section. This navigator does not assess or guarantee entitlement; verify on official portals or with qualified legal advice."
    },
    {
      "title": "Lodge a formal objection or representation, and preserve acknowledgement.",
      "detail": "Submit objections in the manner and within the deadline stated in the notice. Keep the dated acknowledgement and all communication. Use only the notified channel. If the objection window is missed, note the reference and explore review/appeal routes under the applicable law."
    },
    {
      "title": "Export a neutral chronology and seek legal-aid referral.",
      "detail": "Generate a chronological record of all notices, deadlines, submissions, and communications in a neutral, fact-based format. Share this with a legal-aid clinic, bar association or qualified advocate for review of rights and options. This navigator provides referral contacts for state legal-aid services; verify eligibility and availability on the official portal."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record notice type, issuing authority, project reference and response deadline",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Trace the statutory sequence: notification → hearing → objection → award → reference",
      "detail": "Confirm the applicable Act and Section for each step. Note any State rule variants that affect timelines or procedures."
    },
    {
      "id": "task-3",
      "label": "Compile document inventory: ownership/interest, crop, structure, livelihood records",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Distinguish statutory compensation components from project-specific offers",
      "detail": "Compare any offer against the statutory provisions of the applicable Act and Section. Seek qualified advice for a compensation dispute."
    },
    {
      "id": "task-5",
      "label": "Submit objection/representation before the deadline and retain acknowledgement",
      "detail": "Confirm the notified channel and format. Preserve all communication records."
    },
    {
      "id": "task-6",
      "label": "Export neutral chronology and obtain legal-aid referral",
      "detail": "Generate a fact-based chronological record. Refer to state legal-aid services for qualified advice on rights and options."
    }
  ],
  "scenarios": [
    {
      "title": "Notice received with unclear deadline or missing statutory section",
      "response": "Verify the full notification and applicable rules; obtain written clarification from the competent authority promptly. Note the reference for follow-up."
    },
    {
      "title": "Multiple interested parties (co-owners, tenants, leaseholders)",
      "response": "Each interested party should document their interest with supporting records. Submit joint or separate representations as permitted by the applicable procedure. Verify whether all interests are reflected in the notice and award."
    },
    {
      "title": "Objection deadline has passed; exploring review or appeal options",
      "response": "Note the date the deadline passed and the reasons. Check the applicable law for review, revision or reference avenues. Seek qualified legal advice promptly."
    },
    {
      "title": "Project-specific offer received that differs from statutory compensation",
      "response": "Compare the offer against the statutory provisions of the applicable Act and Section. Do not accept or reject without qualified review. This navigator does not determine entitlement; verify on official portals or with a qualified advocate."
    }
  ],
  "sourceHints": [
    "Use the State Revenue / Land Acquisition Department and district collectorate website for the notified project and competent authority.",
    "Check the applicable Act, rules and Official Gazette publication from an official government source.",
    "For legal-aid referral, consult the State Legal Services Authority (SLSA) portal or district legal services committee."
  ],
  "workflow": {
    "title": "Prepare a local action plan",
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "id": "jurisdiction",
        "name": "jurisdiction",
        "label": "State / district / village",
        "type": "text",
        "required": true
      },
      {
        "id": "noticeType",
        "name": "noticeType",
        "label": "Notice type (e.g., preliminary notification, objection call, preliminary award, further declaration)",
        "type": "select",
        "required": true,
        "options": [
          "Preliminary notice / Section 4/19",
          "Objection / hearing stage",
          "Further declaration",
          "Preliminary award",
          "Reference / Court",
          "Unsure"
        ]
      },
      {
        "id": "projectReference",
        "name": "projectReference",
        "label": "Project reference number or name",
        "type": "text",
      "required": true
      },
      {
        "id": "issuingAuthority",
        "name": "issuingAuthority",
        "label": "Issuing authority",
        "type": "text",
        "required": true
      },
      {
        "id": "deadline",
        "name": "deadline",
        "label": "Response deadline stated in notice",
        "type": "date",
        "required": false
      },
      {
        "id": "parcelReference",
        "name": "parcelReference",
        "label": "Survey / khasra / plot reference (avoid full personal IDs)",
        "type": "text",
        "required": true
      },
      {
        "id": "documentInventory",
        "name": "documentInventory",
        "label": "Document inventory status",
        "type": "select",
        "required": false,
        "options": [
          "Ownership/interest record",
          "Crop record",
          "Structure record",
          "Livelihood record",
          "Other"
        ]
      },
      {
        "id": "compensationOfferNotes",
        "name": "compensationOfferNotes",
        "label": "Notes on any compensation offer received (optional)",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the offer and cite the statutory section if known"
      }
    ],
    "nextSteps": [
      "Obtain the complete official notification and verify the parcel description.",
      "Follow only the objection or hearing procedure and deadline stated by the competent authority.",
      "Keep a copy of the representation and acknowledgement; obtain qualified advice for a title or compensation dispute.",
      "Export the neutral chronology and consult legal-aid services for review of rights and options."
    ]
  }
};

export default journey;