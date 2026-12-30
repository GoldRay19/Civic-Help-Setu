import * as domainRules from '../../features/nsoc26-8121-transport-fare/domainRules.js';
import { transportFareFixtures } from '../../features/nsoc26-8121-transport-fare/domainFixtures.js';
export default {
  id: '8121-emergency-public-transport-fare-overcharging-stranded-passenger-grievance-workflow',
  title: '[NSOC26][level3][feature] Emergency public transport fare overcharging and stranded passenger grievance workflow',
  summary: 'Prepare a jurisdiction-aware passenger grievance about emergency fare irregularities, cancelled journeys, inaccessible replacement transport or refund delays, using published operator notices and official escalation routes.',
  focus: 'Includes issue-specific passenger / housing report preparation, source-backed notice register, freshness labels, authority routing, safety checklists and session-only exports.',
  jurisdictionNote: 'Confirm the competent public housing, municipal building or transport operator authority for the exact locality and service. No live safety, fare, refund or availability decision is supplied.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8121,
  "displayTitle": "Emergency public transport fare overcharging and stranded passenger grievance workflow",
  "description": "Prepare a jurisdiction-aware passenger grievance about emergency fare irregularities, cancelled journeys, inaccessible replacement transport or refund delays, using published operator notices and official escalation routes.",
  "safetyNotice": "Do not enter payment card numbers, UPI PINs, OTPs, passwords, ticket barcodes, full booking references or identity documents. This tool does not calculate current fares or guarantee a refund. If stranded in immediate danger, seek help from the transport operator or appropriate emergency authority directly.",
  "reportHeading": "Passenger fare / disruption grievance",
  "reportFields": [
    {
      "name": "area",
      "label": "Route / station / public transport area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "mode",
      "label": "Transport mode",
      "type": "select",
      "required": true,
      "maxLength": 100,
      "options": [
        "City bus",
        "State / intercity bus",
        "Rail service",
        "Metro / suburban transit",
        "Ferry / other public transport"
      ]
    },
    {
      "name": "operator",
      "label": "Operator (if known)",
      "type": "text",
      "required": false,
      "maxLength": 120
    },
    {
      "name": "issueType",
      "label": "Passenger concern",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Fare differs from published notice",
        "Emergency surcharge unclear",
        "Journey cancelled / service disrupted",
        "Replacement transport inaccessible",
        "Refund delayed or refused",
        "Passenger stranded / assistance unclear"
      ]
    },
    {
      "name": "journeyDate",
      "label": "Journey / incident date",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive description (no ticket or payment credentials)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "publicNoticeRef",
      "label": "Published fare / disruption notice reference (optional)",
      "type": "text",
      "required": false,
      "maxLength": 100
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official fare / disruption notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Route / service area covered",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing transport operator / authority",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "sourceUrl",
      "label": "Official fare / service notice URL",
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
        "revised",
        "cancelled",
        "restored",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Use official operator notices to confirm fares and disruption information; do not rely on unofficial social posts.",
    "Do not enter payment credentials, UPI PINs, OTPs, ticket barcodes or full booking references.",
    "If stranded in an unsafe location, seek direct assistance from the operator or appropriate local emergency authority.",
    "Keep receipts and complaint references privately; share redacted evidence only through the operator's official channel."
  ],
  "authorityRoutes": [
    {
      "role": "Transport operator grievance channel",
      "when": "The issue concerns a fare, ticket, cancellation, refund or passenger assistance provided by the operator.",
      "confirm": "The operator's published complaint process, fare notice and acknowledgement procedure."
    },
    {
      "role": "State / UT transport department",
      "when": "The concern involves State bus services, fare notifications or public transport oversight.",
      "confirm": "The current fare notification, competent transport authority and published appeal process."
    },
    {
      "role": "Railway / metro authority",
      "when": "The journey is provided by a railway or metro operator.",
      "confirm": "The operator's official passenger grievance channel and any published refund / disruption rules."
    },
    {
      "role": "Transport regulator / consumer authority",
      "when": "The operator process is exhausted or the issue falls within a published regulatory or consumer-protection route.",
      "confirm": "The current jurisdiction and official escalation process; do not assume every fare complaint is handled by one regulator."
    }
  ],
  "checklistGroups": [
    {
      "id": "fare",
      "title": "Check the published fare",
      "items": [
        "Find the fare chart or emergency fare notice from the operator.",
        "Confirm the route, journey date and applicable service category.",
        "Do not infer a fare from another route or operator."
      ]
    },
    {
      "id": "evidence",
      "title": "Prepare non-sensitive evidence",
      "items": [
        "Keep receipts and ticket references privately.",
        "Redact barcodes, payment credentials and personal identifiers before sharing.",
        "Record the date, route and issue category without account credentials."
      ]
    },
    {
      "id": "assistance",
      "title": "Check passenger support",
      "items": [
        "Confirm the operator's published assistance route for cancellations or stranded passengers.",
        "Ask whether accessible replacement transport is officially provided.",
        "Do not rely on unverified third-party transport offers."
      ]
    },
    {
      "id": "escalation",
      "title": "Follow the grievance sequence",
      "items": [
        "Use the operator's first-level complaint channel.",
        "Keep the official acknowledgement privately.",
        "Use the published appellate or regulatory route only where it applies."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "Fare notice differs from the amount charged",
      "guidance": "Compare route, date, service class and the operator's current notice. Ask the operator for an itemised explanation; the tool does not determine the correct fare."
    },
    {
      "title": "A service is cancelled and replacement transport is unclear",
      "guidance": "Check the operator's official disruption notice and passenger assistance process. Do not assume an alternate service is operating or accessible."
    },
    {
      "title": "Refund is delayed",
      "guidance": "Use the operator's published refund and escalation steps and keep the acknowledgement privately. Do not share payment credentials or UPI PINs."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover State transport department and public service channels."
    },
    {
      "label": "National Consumer Helpline",
      "url": "https://consumerhelpline.gov.in/",
      "note": "Official consumer grievance information; confirm the matter's scope and current process."
    }
  ],
  "exportName": "transport-fare-passenger-grievance",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"transport-fare",
    "tabLabel":"Fare comparison and grievance",
    "title":"Emergency transport fare overcharging and stranded passenger grievance workflow",
    "description":"Compare a cited published fare with a passenger-reported amount and prepare an authority enquiry without making a legal overcharge finding or processing a refund.",
    "boundary":"A numeric difference is only a potential discrepancy. This tool does not determine a legal overcharge, validate a ticket, guarantee a refund or collect passenger identity. Sample records are synthetic.",
    "formTitle":"Prepare a non-identifying fare enquiry",
    "recordsHeading":"Local fare comparison register",
    "searchPlaceholder":"Search district, route or operator",
    "draftTitle":"Public transport fare grievance preparation",
    "exportName":"transport-fare-review-register.csv",
    "draftName":"transport-fare-grievance-note.txt",
    "titleField":"route","areaField":"district","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":30,"initialStatus":"draft",
    "statuses":["draft","fare-check","authority-review","grievance-prepared","refund-requested","refund-confirmed","withdrawn","unverified"],
    "transitions":{"draft":["fare-check","unverified"],"fare-check":["authority-review","grievance-prepared"],"authority-review":["grievance-prepared","refund-requested","withdrawn"],"grievance-prepared":["refund-requested","withdrawn"],"refund-requested":["refund-confirmed","withdrawn"],"refund-confirmed":[],"unverified":["fare-check"],"withdrawn":[]},
    "metricLabels":{"total":"Fare records","stale":"Stale sources","unverified":"Unverified","potentialDifferences":"Potential fare differences","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","operator","route","journeyDate"],
    "exportFields":["localReference","district","operator","route","journeyDate","issueType","publishedFare","chargedFare","fareCurrency","fareSource","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"operator","label":"Public transport operator","type":"text","required":true,"maxLength":120},
      {"name":"route","label":"Route / service identifier","type":"text","required":true,"maxLength":120},
      {"name":"journeyDate","label":"Journey date","type":"date","required":true},
      {"name":"issueType","label":"Grievance category","type":"select","required":true,"options":["Fare amount differs from published source","Passenger stranded after service disruption","Published fare notice needs review"]},
      {"name":"publishedFare","label":"Published fare amount, if sourced","type":"text","required":false,"maxLength":20},
      {"name":"chargedFare","label":"Passenger-reported amount charged","type":"text","required":false,"maxLength":20},
      {"name":"fareCurrency","label":"Currency code","type":"text","required":true,"maxLength":3},
      {"name":"fareSource","label":"Published fare source title","type":"text","required":false,"maxLength":120},
      {"name":"sourceUrl","label":"Official fare/source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local grievance status","type":"select","required":true,"options":["draft","fare-check","authority-review","grievance-prepared","refund-requested","refund-confirmed","withdrawn","unverified"]}
    ],
    "initialRecords":transportFareFixtures,
    "disclaimer":"No passenger identity, ticket ID or payment account is collected. The tool does not adjudicate overcharging or process refunds."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
