import * as domainRules from '../../features/nsoc26-8125-public-works/domainRules.js';
import { publicWorksFixtures } from '../../features/nsoc26-8125-public-works/domainFixtures.js';
export default {
  id: '8125-emergency-public-works-contractor-failure-urgent-repair-escalation-tracker',
  title: '[NSOC26][level3][feature] Emergency public works contractor failure and urgent repair escalation tracker',
  summary: 'Connect privacy-safe public reports of urgent road, drainage, water and public-facility defects with published work orders, responsible departments and official escalation routes. Distinguish resident observations from official inspection findings.',
  focus: 'Includes issue-specific report preparation, source-backed work / route notice register, freshness labels, authority routing, safety checklists and session-only exports.',
  jurisdictionNote: 'The responsible public asset owner, ferry operator or district authority must be confirmed from a current official notice. This workspace does not supply live operational status or alternate route availability.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8125,
  "displayTitle": "Emergency public works contractor failure and urgent repair escalation tracker",
  "description": "Connect privacy-safe public reports of urgent road, drainage, water and public-facility defects with published work orders, responsible departments and official escalation routes. Distinguish resident observations from official inspection findings.",
  "safetyNotice": "Do not enter damaged structures, drains, roadwork areas or restricted public works sites. Do not confront contractors or attempt repairs. This tracker cannot assess engineering safety, verify contractor performance or dispatch an emergency crew.",
  "reportHeading": "Public works defect / contractor performance concern",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate public asset location",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "assetType",
      "label": "Public asset type",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Road / footpath",
        "Drainage / stormwater",
        "Public water infrastructure",
        "Public building / facility",
        "Streetlight / public utility",
        "Other / not known"
      ]
    },
    {
      "name": "issueType",
      "label": "Observed issue",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Urgent repair not completed",
        "Published work order status unclear",
        "Repeated service failure",
        "Worksite appears abandoned",
        "Access / public safety obstruction",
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
      "name": "description",
      "label": "Non-sensitive observation from a safe public place",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "workOrderRef",
      "label": "Published work-order / tender reference (optional)",
      "type": "text",
      "required": false,
      "maxLength": 100
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official work order / repair notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Asset location / jurisdiction",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Asset-owning department",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "sourceUrl",
      "label": "Official work order / notice URL",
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
      "label": "Published work status",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "planned",
        "in-progress",
        "delayed",
        "completed",
        "cancelled",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Stay outside damaged or restricted public works areas; do not attempt inspection or repair.",
    "For an immediate threat to life, use the appropriate emergency channel directly.",
    "Describe only observable defects from a safe public location; do not assign blame or infer contractor fault.",
    "Do not publish personal details of workers, contractors or residents."
  ],
  "authorityRoutes": [
    {
      "role": "Asset-owning public department",
      "when": "The defect relates to a road, drain, water asset, building or other public infrastructure.",
      "confirm": "The department responsible for the asset and its official work-order / grievance record."
    },
    {
      "role": "Municipal engineering / local body",
      "when": "The asset is a municipal road, footpath, drain, streetlight or local public facility.",
      "confirm": "Ward / zone ownership and the municipal engineering complaint process."
    },
    {
      "role": "State Public Works Department",
      "when": "The asset is maintained by a State public works division.",
      "confirm": "The division responsible for the road or facility and the published repair order."
    },
    {
      "role": "Utility-owning department",
      "when": "The defect belongs to a water, electricity, sewer or other utility provider.",
      "confirm": "The utility asset owner and its official repair escalation route; a contractor is not automatically the responsible authority."
    }
  ],
  "checklistGroups": [
    {
      "id": "asset",
      "title": "Identify the public asset",
      "items": [
        "Record the public asset type and approximate location.",
        "Confirm which department owns or maintains the asset.",
        "Do not infer ownership from a contractor vehicle or site board alone."
      ]
    },
    {
      "id": "workorder",
      "title": "Check published work-order details",
      "items": [
        "Record the official work-order or tender reference if published.",
        "Check the issuing department, date and scope of work.",
        "Distinguish a planned or in-progress order from a verified completion notice."
      ]
    },
    {
      "id": "evidence",
      "title": "Prepare a safe observation",
      "items": [
        "Describe the visible issue from a safe public place.",
        "Do not enter a site or collect evidence in traffic or hazardous areas.",
        "Avoid personal data and unverified accusations."
      ]
    },
    {
      "id": "escalation",
      "title": "Escalate through the asset owner",
      "items": [
        "Use the asset-owning department's published complaint route.",
        "Retain any official acknowledgement privately.",
        "Treat community observations as unverified until an authorised inspection occurs."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "The contractor and department disagree about responsibility",
      "guidance": "Use the published work order and asset register to identify the department that owns the public asset. Do not treat the contractor as the final complaint authority."
    },
    {
      "title": "A work order is marked completed but the defect remains visible",
      "guidance": "Report the discrepancy with the work-order reference and observation date. The platform cannot determine whether the official inspection accepted the work."
    },
    {
      "title": "A similar defect report already exists",
      "guidance": "Compare asset location, issue type and date. Where possible, add information to the existing authority reference instead of duplicating the complaint."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover the relevant State / local public works department."
    },
    {
      "label": "CPGRAMS",
      "url": "https://pgportal.gov.in/",
      "note": "Use only for matters within Central Government grievance jurisdiction."
    }
  ],
  "exportName": "public-works-urgent-repair-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"public-works",
    "tabLabel":"Public works repair escalation",
    "title":"Emergency public works contractor failure and urgent repair tracker",
    "description":"Prepare a neutral public asset report, compare published work-order notices and track authority follow-up without treating a resident observation as proof of contractor failure.",
    "boundary":"A resident observation is not an official contractor finding. Do not attempt repairs, enter drains or climb public infrastructure. Do not publish contractor personal contact details. Sample records are synthetic.",
    "formTitle":"Prepare a public asset issue record",
    "recordsHeading":"Local public works register",
    "searchPlaceholder":"Search area, asset type or work order",
    "draftTitle":"Public works urgent repair preparation note",
    "exportName":"public-works-escalation-register.csv",
    "draftName":"public-works-escalation-note.txt",
    "titleField":"publicAsset","areaField":"area","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":30,"initialStatus":"draft",
    "statuses":["draft","observation-recorded","authority-review","contractor-notified","repair-scheduled","repair-confirmed","withdrawn","unverified"],
    "transitions":{"draft":["observation-recorded","unverified"],"observation-recorded":["authority-review","withdrawn"],"authority-review":["contractor-notified","repair-scheduled","withdrawn"],"contractor-notified":["repair-scheduled","withdrawn"],"repair-scheduled":["repair-confirmed","withdrawn"],"repair-confirmed":[],"unverified":["authority-review"],"withdrawn":[]},
    "metricLabels":{"total":"Local records","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn","authorityFindings":"Authority findings"},
    "duplicateKeys":["district","area","publicAsset","observationDate"],
    "exportFields":["localReference","district","area","publicAsset","workOrderReference","authority","contractorStatus","issueObserved","observationDate","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"area","label":"Public asset area / segment","type":"text","required":true,"maxLength":120},
      {"name":"publicAsset","label":"Public asset type","type":"select","required":true,"options":["Public road","Public drain","Bridge","Streetlight","Public water asset"]},
      {"name":"workOrderReference","label":"Public work-order reference, if known","type":"text","required":false,"maxLength":80},
      {"name":"authority","label":"Responsible public authority","type":"text","required":false,"maxLength":120},
      {"name":"contractorStatus","label":"Status stated in public notice / report","type":"select","required":true,"options":["Work progress notice published","Community report of delay","Work suspended notice","Withdrawn notice","Unknown"]},
      {"name":"claimType","label":"Evidence classification","type":"select","required":true,"options":["Resident observation","authority-confirmed contractor failure"]},
      {"name":"issueObserved","label":"Neutral public asset observation","type":"textarea","required":true,"maxLength":240},
      {"name":"observationDate","label":"Date observed","type":"date","required":true},
      {"name":"sourceUrl","label":"Official source URL, if available","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","observation-recorded","authority-review","contractor-notified","repair-scheduled","repair-confirmed","withdrawn","unverified"]}
    ],
    "initialRecords":publicWorksFixtures,
    "disclaimer":"No repair order is created and no contractor failure is adjudicated. Local records remain in this browser session and are not submitted."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
