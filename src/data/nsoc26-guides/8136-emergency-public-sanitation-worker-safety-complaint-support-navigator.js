import * as domainRules from '../../features/nsoc26-8136-sanitation-worker/domainRules.js';
import { sanitationSupportFixtures } from '../../features/nsoc26-8136-sanitation-worker/domainFixtures.js';
export default {
  id: '8136-emergency-public-sanitation-worker-safety-complaint-support-navigator',
  title: '[NSOC26][level3][feature] Public emergency sanitation worker safety complaint and support navigator',
  summary: 'Prepare a privacy-safe report about unsafe sanitation response conditions, unavailable protective support, delayed wages or relief, and worker support needs. Route concerns to the municipal, labour or occupational safety authority based on responsibility.',
  focus: 'Includes issue-specific reporting, a local source-backed notice register, duplicate review, freshness labels, authority routing, safety checklists and session-only exports.',
  jurisdictionNote: 'The competent authority depends on the exact locality, employer, facility or service owner. Confirm jurisdiction and the current grievance route from an authority-published source.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8136,
  "displayTitle": "Public emergency sanitation worker safety complaint and support navigator",
  "description": "Prepare a privacy-safe report about unsafe sanitation response conditions, unavailable protective support, delayed wages or relief, and worker support needs. Route concerns to the municipal, labour or occupational safety authority based on responsibility.",
  "safetyNotice": "Do not enter drains, sewers, waste pits or hazardous work zones; do not attempt rescue or equipment operation. The workspace does not provide hazardous-work instructions or replace emergency medical, rescue or labour-authority services. Do not identify workers publicly.",
  "reportHeading": "Sanitation worker safety / support concern",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate worksite / municipal area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "concernType",
      "label": "Type of concern",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Unsafe worksite conditions",
        "Protective equipment / support unavailable",
        "Delayed wages or emergency relief",
        "Injury support or medical referral concern",
        "Work allocation / rest or sanitation facility concern",
        "Other / uncertain"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date observed",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "workerCategory",
      "label": "General worker category (no names)",
      "type": "select",
      "required": true,
      "maxLength": 100,
      "options": [
        "Municipal sanitation staff",
        "Contracted sanitation workforce",
        "Waste collection workers",
        "Drainage / sewer maintenance workforce",
        "Other / not known"
      ]
    },
    {
      "name": "description",
      "label": "Non-identifying description of the concern",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "employerType",
      "label": "Public body / contractor type (if confirmed)",
      "type": "text",
      "required": false,
      "maxLength": 120
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official worker safety / support notice",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Jurisdiction / worksite area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing labour / municipal authority",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "sourceUrl",
      "label": "Official source URL",
      "type": "url",
      "required": true,
      "maxLength": 500
    },
    {
      "name": "verifiedAt",
      "label": "Last checked date",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "status",
      "label": "Notice state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "corrected",
        "withdrawn",
        "under-review",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "If a worker faces immediate danger, use the appropriate emergency response channel directly; do not enter a hazardous area.",
    "Do not attempt sewer, drain, waste-pit or machinery work based on information in this guide.",
    "Do not publish worker names, phone numbers, photographs, identity documents or medical records.",
    "Describe the worksite and concern in general terms and allow the competent authority to investigate."
  ],
  "authorityRoutes": [
    {
      "role": "Municipal sanitation department",
      "when": "The concern relates to municipal waste collection, public sanitation work allocation or municipal facilities.",
      "confirm": "The municipal department and ward / zone responsible for the worksite."
    },
    {
      "role": "District labour office / State labour department",
      "when": "The concern involves wages, contractor obligations, worker welfare or labour protections.",
      "confirm": "The applicable labour office and official complaint process for the worker category."
    },
    {
      "role": "Occupational safety authority",
      "when": "The issue concerns workplace safety, hazardous conditions or statutory safety compliance.",
      "confirm": "The competent inspectorate or authority for the establishment and work type."
    },
    {
      "role": "Worker welfare board / support agency",
      "when": "A worker may qualify for a published welfare or relief support process.",
      "confirm": "Registration requirements and current scheme rules from the official board; do not promise eligibility."
    }
  ],
  "checklistGroups": [
    {
      "id": "privacy",
      "title": "Protect worker identity",
      "items": [
        "Do not enter worker names, phone numbers, Aadhaar or identity documents.",
        "Do not publish photographs showing identifiable workers or patients.",
        "Use a general worksite description and approximate public location."
      ]
    },
    {
      "id": "safety",
      "title": "Record the concern safely",
      "items": [
        "Do not enter a hazardous worksite or attempt a rescue.",
        "Record only what can be observed safely from a public location.",
        "Seek emergency assistance directly for immediate danger or injury."
      ]
    },
    {
      "id": "authority",
      "title": "Identify the responsible authority",
      "items": [
        "Separate municipal service delivery from employer and labour obligations.",
        "Confirm whether the workforce is municipal, contracted or another category.",
        "Use only an official authority directory or published notice."
      ]
    },
    {
      "id": "support",
      "title": "Prepare a support enquiry",
      "items": [
        "Check the official worker welfare or labour department instructions.",
        "List only non-sensitive questions and relevant dates.",
        "Keep official acknowledgement and personal case records privately."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "The worker's employer is unclear",
      "guidance": "Do not infer employer responsibility from uniforms or contractor logos. Ask the municipal department or labour office to identify the responsible employer and competent authority."
    },
    {
      "title": "The report concerns unsafe hazardous work",
      "guidance": "Do not provide technical instructions or encourage intervention. Keep a safe distance and use the appropriate emergency or occupational safety channel."
    },
    {
      "title": "A wage or relief concern overlaps with a safety complaint",
      "guidance": "Record the issues separately and confirm whether municipal, labour and welfare authorities have different roles. Do not assume one complaint channel resolves every issue."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "Ministry of Labour and Employment",
      "url": "https://labour.gov.in/",
      "note": "Official labour policy and department starting point; local jurisdiction must still be confirmed."
    },
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover State labour and municipal service channels."
    }
  ],
  "exportName": "sanitation-worker-support-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"sanitation-worker",
    "tabLabel":"Worker safety support navigator",
    "title":"Sanitation worker safety and support pathways",
    "description":"Prepare a privacy-safe support enquiry for protective support gaps, unsafe emergency assignments, wage/relief delays or municipal service concerns.",
    "boundary":"This navigator does not collect worker identities, provide hazardous work instructions, adjudicate employment claims or submit a complaint. Do not enter confined spaces, drains or waste-handling areas to gather evidence.",
    "formTitle":"Prepare a non-identifying support record",
    "recordsHeading":"Local support pathway register",
    "searchPlaceholder":"Search service area, issue category or support route",
    "draftTitle":"Sanitation worker support preparation note",
    "exportName":"sanitation-worker-support-register.csv",
    "draftName":"sanitation-worker-support-note.txt",
    "titleField":"issueCategory","areaField":"serviceArea","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":30,"initialStatus":"draft",
    "statuses":["draft","prepared","authority-review","support-referral","follow-up","closed","unverified"],
    "transitions":{"draft":["prepared","unverified"],"prepared":["authority-review","support-referral"],"authority-review":["follow-up","support-referral","closed"],"support-referral":["follow-up","closed"],"follow-up":["closed"],"unverified":["prepared"],"closed":[]},
    "metricLabels":{"total":"Local records","stale":"Stale routes","unverified":"Unverified","closed":"Closed locally"},
    "duplicateKeys":["serviceArea","issueCategory","observedDate","affectedService"],
    "exportFields":["localReference","serviceArea","issueCategory","affectedService","reportingRoute","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"serviceArea","label":"District / broad service area","type":"text","required":true,"maxLength":100},
      {"name":"issueCategory","label":"Support concern","type":"select","required":true,"options":["Protective support unavailable","Unsafe emergency assignment","Wage or relief delay","Service grievance"]},
      {"name":"affectedService","label":"Public sanitation service","type":"text","required":true,"maxLength":120},
      {"name":"observedDate","label":"Date observed","type":"date","required":true},
      {"name":"reportingRoute","label":"Authority category to confirm","type":"select","required":true,"options":["Municipal sanitation department","Labour department","Occupational safety authority","District administration","Not known yet"]},
      {"name":"publicSummary","label":"Non-identifying summary","type":"textarea","required":true,"maxLength":300},
      {"name":"sourceUrl","label":"Official process/source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local preparation status","type":"select","required":true,"options":["draft","prepared","authority-review","support-referral","follow-up","closed","unverified"]}
    ],
    "initialRecords":sanitationSupportFixtures,
    "disclaimer":"Do not add worker names, phone numbers, employee IDs or private addresses. Records remain local and are not submitted."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
