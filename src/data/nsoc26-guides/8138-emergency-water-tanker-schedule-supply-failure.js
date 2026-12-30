import * as domainRules from '../../features/nsoc26-8138-water-tanker/domainRules.js';
import { waterTankerFixtures } from '../../features/nsoc26-8138-water-tanker/domainFixtures.js';
export default {
  id: '8138-emergency-water-tanker-schedule-supply-failure',
  title: '[NSOC26][level3][feature] Public emergency water tanker schedule and supply failure escalation',
  summary: 'Compare authority-published tanker schedules and record a missed or changed supply event by locality. This navigator does not show live tanker locations or promise a delivery.',
  focus: 'Includes a local incident preparation workflow, duplicate review, source-backed notice register, freshness labels, authority routing, safety checklist and downloadable session export.',
  jurisdictionNote: 'The competent authority depends on the exact locality, asset or service owner. Confirm ownership, notice status and current grievance route from an authority-published source. This workspace has no live government feed.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8138,
  "displayTitle": "Public emergency water tanker schedule and supply failure escalation",
  "description": "Compare authority-published tanker schedules and record a missed or changed supply event by locality. This navigator does not show live tanker locations or promise a delivery.",
  "safetyNotice": "Do not approach moving tankers, climb onto vehicles, interfere with water equipment or enter restricted supply sites. Do not assume water is safe to drink based on this schedule tool; follow public-health advisories and the supplier's instructions.",
  "reportHeading": "Missed tanker / supply failure report",
  "reportFields": [
    {
      "name": "area",
      "label": "Locality / ward / settlement",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "scheduleDate",
      "label": "Scheduled service date",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "provider",
      "label": "Published supplier / local body (if known)",
      "type": "text",
      "required": false,
      "maxLength": 160
    },
    {
      "name": "failureType",
      "label": "What changed?",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Tanker did not arrive",
        "Schedule time changed without notice",
        "Published supply point inaccessible",
        "Quantity / coverage concern",
        "Schedule conflict between wards",
        "Other / unclear"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date issue was observed",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive details (no household identifiers)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official tanker schedule / notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Ward / locality covered",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Publishing water authority / local body",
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
      "label": "Schedule status",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "suspended",
        "reopened",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Check the latest public notice from the water authority before travelling to a supply point.",
    "Do not rely on forwarded messages or an unverified live-location claim.",
    "Do not share household phone numbers, identity documents or exact private addresses in a public report.",
    "For water-quality concerns, follow the public-health authority's current advisory; a delivery schedule does not certify potability."
  ],
  "authorityRoutes": [
    {
      "role": "Municipal water department",
      "when": "The service is provided by a municipal corporation, council or local body.",
      "confirm": "Ward coverage, supply-point ownership and official tanker schedule."
    },
    {
      "role": "Rural water supply / PHED",
      "when": "The locality is served by a State rural water supply or public health engineering department.",
      "confirm": "Block / panchayat coverage and the responsible scheme or division."
    },
    {
      "role": "District administration / disaster control",
      "when": "Tanker supply is part of a formally announced emergency relief operation.",
      "confirm": "The published relief order and designated district coordination office."
    },
    {
      "role": "Public health authority",
      "when": "The concern is water quality or a public-health advisory rather than a missed delivery.",
      "confirm": "Current official water-quality notice and safe alternative guidance."
    }
  ],
  "checklistGroups": [
    {
      "id": "schedule",
      "title": "Verify the published schedule",
      "items": [
        "Record the schedule publication date and last checked date.",
        "Confirm the ward / locality boundary and named supply point.",
        "Compare any changed schedule with the latest authority notice."
      ]
    },
    {
      "id": "overlap",
      "title": "Resolve overlapping locality coverage",
      "items": [
        "Check whether two wards or villages share a supply point.",
        "Do not assume that one ward's schedule applies to the neighbouring ward.",
        "Ask the publishing authority to clarify conflicting coverage."
      ]
    },
    {
      "id": "report",
      "title": "Prepare a missed-service report",
      "items": [
        "Record the scheduled date and the observed service gap.",
        "Use the public locality or ward, not a household address.",
        "Avoid personal phone numbers and identity details."
      ]
    },
    {
      "id": "followup",
      "title": "Escalate through the provider",
      "items": [
        "Use the water department's published complaint route.",
        "Keep an official reference number privately after submission.",
        "Treat this page's reference as local preparation only."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "Two notices show different tanker times",
      "guidance": "Compare issuing authority, publication timestamp, locality coverage and whether one notice explicitly supersedes the other. If unclear, ask the water authority to confirm; do not select a time by guess."
    },
    {
      "title": "Neighbouring wards share a supply point",
      "guidance": "Record both named coverage areas and ask the authority to confirm the intended schedule. Do not infer priority or entitlement from a map boundary."
    },
    {
      "title": "No schedule is published for the locality",
      "guidance": "The tool should show no verified notice rather than inventing a timetable. Contact the responsible local water department using its official directory."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover State and local water-service departments."
    },
    {
      "label": "National Portal of India",
      "url": "https://www.india.gov.in/",
      "note": "Find official State/UT department portals; local schedule availability must be confirmed."
    }
  ],
  "exportName": "emergency-water-supply-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey": "water-tanker",
    "tabLabel": "Tanker schedule reconciliation",
    "title": "Published tanker schedule reconciliation",
    "description": "Compare locality-based public schedules, identify overlapping windows and prepare a missed-service note without implying live tanker movement.",
    "boundary": "This module does not display vehicle GPS, driver contacts, live tanker positions, water stock or guaranteed delivery. All included examples are synthetic.",
    "formTitle": "Add a published schedule reference",
    "recordsHeading": "Local schedule register",
    "searchPlaceholder": "Search ward, public point or provider",
    "draftTitle": "Water tanker schedule review note",
    "exportName": "water-tanker-schedule-register.csv",
    "draftName": "water-tanker-schedule-review.txt",
    "titleField": "servicePoint",
    "areaField": "serviceArea",
    "statusField": "status",
    "sourceField": "sourceUrl",
    "verifiedField": "verifiedAt",
    "maxAgeDays": 7,
    "initialStatus": "draft",
    "statuses": ["draft","published","changed","cancelled","superseded","unverified"],
    "transitions": {
      "draft": ["published","unverified"],
      "published": ["changed","cancelled","superseded"],
      "changed": ["published","cancelled","superseded"],
      "unverified": ["draft","published"],
      "cancelled": [],
      "superseded": []
    },
    "metricLabels": {"total":"Schedule records","stale":"Stale sources","unverified":"Unverified","conflicts":"Overlapping windows"},
    "fields": [
      {"name":"serviceArea","label":"District / service area","type":"text","required":true,"maxLength":100},
      {"name":"ward","label":"Ward / local coverage","type":"text","required":true,"maxLength":60},
      {"name":"provider","label":"Publishing department / provider","type":"text","required":true,"maxLength":100},
      {"name":"servicePoint","label":"Public distribution point","type":"text","required":true,"maxLength":120},
      {"name":"scheduledDate","label":"Published schedule date","type":"date","required":true,"allowFuture":true},
      {"name":"windowStart","label":"Window start (24-hour time)","type":"time","required":true},
      {"name":"windowEnd","label":"Window end (24-hour time)","type":"time","required":true},
      {"name":"scheduleReference","label":"Public schedule / notice reference","type":"text","required":false,"maxLength":80},
      {"name":"sourceUrl","label":"Authority-published schedule URL","type":"url","required":true,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":true,"allowFuture":false},
      {"name":"status","label":"Local record status","type":"select","required":true,"options":["draft","published","changed","cancelled","superseded","unverified"]}
    ],
    "initialRecords": waterTankerFixtures,
    "disclaimer": "Local records and statuses stay in this browser session. Nothing is sent to a water authority, no tanker location is shown and no delivery is guaranteed."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
