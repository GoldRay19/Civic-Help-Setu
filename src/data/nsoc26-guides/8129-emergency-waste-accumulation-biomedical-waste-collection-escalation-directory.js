import * as domainRules from '../../features/nsoc26-8129-waste/domainRules.js';
import { wasteFixtures } from '../../features/nsoc26-8129-waste/domainFixtures.js';
export default {
  id: '8129-emergency-waste-accumulation-biomedical-waste-collection-escalation-directory',
  title: '[NSOC26][level3][feature] Emergency waste accumulation and biomedical waste collection escalation directory',
  summary: 'Help residents and facilities identify separate official routes for municipal household-waste collection disruption and regulated biomedical-waste collection failures, with source-backed authority details and safe reporting guidance.',
  focus: 'Includes an issue-specific reporting workflow, source-backed notice register, freshness labels, privacy checks, authority routing, readiness checklist and session-only exports.',
  jurisdictionNote: 'Confirm the responsible public facility owner, municipal body, regulator or district authority from a current official source. Do not infer local availability or authorisation.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8129,
  "displayTitle": "Emergency waste accumulation and biomedical waste collection escalation directory",
  "description": "Help residents and facilities identify separate official routes for municipal household-waste collection disruption and regulated biomedical-waste collection failures, with source-backed authority details and safe reporting guidance.",
  "safetyNotice": "Do not sort, open, move, burn, compact, transport or otherwise handle suspected biomedical, infectious, sharps or unknown hazardous waste. Keep away from the material and use the responsible facility or municipal authority's published reporting route. This guide is not a hazardous-waste handling manual.",
  "reportHeading": "Waste collection disruption report",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate locality / facility area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "wasteType",
      "label": "Waste stream (do not handle to identify)",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Household / municipal solid waste",
        "Healthcare / biomedical waste concern",
        "Public sanitation collection point",
        "Waste type unknown"
      ]
    },
    {
      "name": "disruptionType",
      "label": "Collection issue",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Scheduled collection missed",
        "Accumulation at public collection point",
        "Authorised collection service not confirmed",
        "Facility collection disruption",
        "Repeated missed pickup",
        "Other / unclear"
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
      "label": "Non-technical observation from a safe distance",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "facilityType",
      "label": "Facility context (if applicable)",
      "type": "select",
      "required": false,
      "maxLength": 100,
      "options": [
        "Household locality",
        "Healthcare facility",
        "Public institution",
        "Municipal collection point",
        "Not known"
      ]
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official collection / authorisation notice",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Jurisdiction / facility coverage",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing municipal / pollution-control authority",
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
      "label": "Published service state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "suspended",
        "corrected",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Do not touch, open, sort, move or transport suspected biomedical or hazardous waste.",
    "Keep a safe distance and avoid direct contact with waste, sharps or leaking containers.",
    "Do not identify a waste stream by handling it; use only the facility's or authority's published classification.",
    "For immediate exposure or injury, seek appropriate emergency medical assistance directly."
  ],
  "authorityRoutes": [
    {
      "role": "Municipal solid-waste department",
      "when": "The issue concerns household waste, public bins, street sweeping or municipal collection schedules.",
      "confirm": "Ward / zone jurisdiction and the current municipal collection complaint route."
    },
    {
      "role": "Healthcare facility administrator",
      "when": "Biomedical waste collection has failed at a hospital, clinic or other healthcare facility.",
      "confirm": "The facility's authorised biomedical-waste operator and internal escalation process; do not approach waste storage areas."
    },
    {
      "role": "State Pollution Control Board / Pollution Control Committee",
      "when": "The concern relates to regulated biomedical-waste authorisation, compliance or an operator's regulatory status.",
      "confirm": "The current State/UT board directory and its published complaint process."
    },
    {
      "role": "Authorised biomedical-waste treatment operator",
      "when": "A healthcare facility needs to confirm its contracted collection arrangement.",
      "confirm": "The operator's authorisation and service coverage through the facility or regulator, not an unverified public listing."
    }
  ],
  "checklistGroups": [
    {
      "id": "classify",
      "title": "Separate the waste pathways",
      "items": [
        "Choose household / municipal waste or regulated biomedical waste only from known context.",
        "If the waste type is unknown, leave it unknown; do not inspect or handle it.",
        "Use a separate authority route for healthcare-facility biomedical waste."
      ]
    },
    {
      "id": "safety",
      "title": "Report without handling",
      "items": [
        "Stay away from suspected infectious waste, sharps, leaking containers and unknown materials.",
        "Do not open bags, move containers or attempt cleanup.",
        "Describe only the visible collection disruption from a safe public place."
      ]
    },
    {
      "id": "authority",
      "title": "Confirm authorised collection",
      "items": [
        "For household waste, confirm the municipal ward / zone and collection provider.",
        "For biomedical waste, confirm the facility's authorised operator and regulator.",
        "Do not treat a private directory or forwarded phone number as proof of authorisation."
      ]
    },
    {
      "id": "followup",
      "title": "Escalate and retain records",
      "items": [
        "Use the municipal or regulator's published complaint channel.",
        "Keep official acknowledgements and facility records privately.",
        "Do not publish patient, worker or facility security details."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "The waste stream is unclear",
      "guidance": "Do not handle or open the material to identify it. Mark the category unknown and notify the municipal or facility authority through its published process."
    },
    {
      "title": "Biomedical waste collection is missed",
      "guidance": "The healthcare facility should follow its authorised operator and regulatory escalation process. Members of the public should not enter storage areas or attempt collection."
    },
    {
      "title": "A private operator claims to be authorised",
      "guidance": "Do not rely on an advertisement or message. The healthcare facility or regulator should confirm authorisation and service coverage from current official records."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "Central Pollution Control Board",
      "url": "https://cpcb.nic.in/",
      "note": "National regulatory information; State Pollution Control Boards / Committees handle relevant local regulatory functions."
    },
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover municipal and State public service channels."
    }
  ],
  "exportName": "waste-collection-disruption-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"waste-collection",
    "tabLabel":"Waste stream and operator escalation",
    "title":"Emergency waste accumulation and biomedical collection tracker",
    "description":"Separate municipal collection issues from biomedical waste concerns and verify the responsible authority and authorised operator before a collection status is recorded.",
    "boundary":"Residents must not handle, open, sort, move, transport or dispose of biomedical waste. Patient and facility case details are not collected. Sample records are synthetic.",
    "formTitle":"Prepare a public collection escalation record",
    "recordsHeading":"Local waste collection register",
    "searchPlaceholder":"Search area, waste stream or collection point",
    "draftTitle":"Waste collection escalation note",
    "exportName":"waste-collection-register.csv",
    "draftName":"waste-collection-escalation.txt",
    "titleField":"issueType","areaField":"serviceArea","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":14,"initialStatus":"draft",
    "statuses":["draft","authority-review","operator-confirmed","collection-scheduled","collected","withdrawn","unverified"],
    "transitions":{"draft":["authority-review","unverified"],"authority-review":["operator-confirmed","withdrawn"],"operator-confirmed":["collection-scheduled","withdrawn"],"collection-scheduled":["collected","withdrawn"],"collected":[],"unverified":["authority-review"],"withdrawn":[]},
    "metricLabels":{"total":"Local records","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn","biomedicalUnconfirmed":"Biomedical operator unconfirmed"},
    "duplicateKeys":["serviceArea","wasteStream","collectionPoint","observedDate"],
    "exportFields":["localReference","serviceArea","wasteStream","collectionPoint","issueType","operatorAuthorisation","authority","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"serviceArea","label":"District / broad service area","type":"text","required":true,"maxLength":100},
      {"name":"wasteStream","label":"Waste stream","type":"select","required":true,"options":["Municipal solid waste","Biomedical waste"]},
      {"name":"collectionPoint","label":"Public collection point / facility category","type":"text","required":true,"maxLength":120},
      {"name":"issueType","label":"Collection issue","type":"select","required":true,"options":["Missed public collection","Authorised collection confirmation required","Published collection notice needs review"]},
      {"name":"operatorAuthorisation","label":"Operator authorisation status","type":"select","required":true,"options":["not-applicable","awaiting-confirmation","confirmed-by-authority"]},
      {"name":"observedDate","label":"Date observed","type":"date","required":true},
      {"name":"publicSummary","label":"Neutral public service summary","type":"textarea","required":true,"maxLength":240},
      {"name":"authority","label":"Responsible authority","type":"text","required":false,"maxLength":120},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","authority-review","operator-confirmed","collection-scheduled","collected","withdrawn","unverified"]}
    ],
    "initialRecords":wasteFixtures,
    "disclaimer":"No waste is collected or handled by this tool. Biomedical waste requires an authority-confirmed authorised operator. No complaint or collection dispatch is submitted."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
