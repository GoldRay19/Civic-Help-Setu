import * as domainRules from '../../features/nsoc26-8139-roadwork/domainRules.js';
import { roadworkFixtures } from '../../features/nsoc26-8139-roadwork/domainFixtures.js';
export default {
  id: '8139-emergency-roadwork-excavation-hazard-reporting',
  title: '[NSOC26][level3][feature] Emergency public roadwork and excavation hazard reporting',
  summary: 'Prepare a privacy-safe report about an exposed or unmarked public excavation, damaged barricade or blocked pedestrian route. Record approximate location and route the concern by road ownership without approaching the hazard.',
  focus: 'Includes a local incident preparation workflow, duplicate review, source-backed notice register, freshness labels, authority routing, safety checklist and downloadable session export.',
  jurisdictionNote: 'The competent authority depends on the exact locality, asset or service owner. Confirm ownership, notice status and current grievance route from an authority-published source. This workspace has no live government feed.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8139,
  "displayTitle": "Emergency public roadwork and excavation hazard reporting",
  "description": "Prepare a privacy-safe report about an exposed or unmarked public excavation, damaged barricade or blocked pedestrian route. Record approximate location and route the concern by road ownership without approaching the hazard.",
  "safetyNotice": "Do not approach, enter, touch, measure or photograph an excavation from an unsafe position. Move away, warn others only if it is safe to do so, and use the relevant emergency service if there is immediate danger. This tool cannot dispatch help or determine site safety.",
  "reportHeading": "Roadwork / excavation hazard report",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate location (ward, road name or nearby public landmark)",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "hazardType",
      "label": "Observed hazard",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Unmarked excavation",
        "Damaged or missing barricade",
        "Blocked pedestrian route",
        "Open utility trench",
        "Roadwork debris or obstruction",
        "Other visible hazard"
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
      "name": "accessImpact",
      "label": "Pedestrian / emergency access impact",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Footpath fully blocked",
        "Accessible route unclear",
        "Vehicle access affected",
        "No safe crossing visible",
        "Other / unsure"
      ]
    },
    {
      "name": "description",
      "label": "Brief non-sensitive observation",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "workOrder",
      "label": "Published work-order reference (if known)",
      "type": "text",
      "required": false,
      "maxLength": 80
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official worksite notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Covered road / locality",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Road owner / issuing authority",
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
      "label": "Published worksite status",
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
    "Keep a safe distance; do not enter the work zone or move barricades.",
    "Do not take photographs if doing so requires approaching traffic, a trench or unstable ground.",
    "If there is immediate risk to life, contact the locally applicable emergency service directly.",
    "Describe only what can be seen safely from a public place; do not speculate about structural or utility conditions."
  ],
  "authorityRoutes": [
    {
      "role": "Road-owning agency",
      "when": "The affected road is maintained by a municipal, district, State or national road authority.",
      "confirm": "Road ownership and the published work-order reference from the authority's official asset or tender notice."
    },
    {
      "role": "Municipal / local body",
      "when": "The location is a municipal street, footpath or local public access route.",
      "confirm": "Ward boundary, municipal road register and the current complaint channel."
    },
    {
      "role": "Utility owner",
      "when": "The excavation appears connected to a water, sewer, electricity, gas or telecom utility.",
      "confirm": "The utility responsible for the work permit; do not assume the visible contractor is the authority."
    },
    {
      "role": "Highway authority",
      "when": "The road is part of a notified national or State highway.",
      "confirm": "The notified road authority or concessionaire through an official directory; do not infer ownership from road appearance."
    }
  ],
  "checklistGroups": [
    {
      "id": "safe",
      "title": "Safety before reporting",
      "items": [
        "Remain outside the work zone and away from traffic.",
        "Do not move barriers, cones, covers or equipment.",
        "Use emergency channels directly for an immediate threat to life."
      ]
    },
    {
      "id": "location",
      "title": "Describe the public location",
      "items": [
        "Use a road name, ward or nearby public landmark rather than a home address.",
        "Record the observation date and visible access impact.",
        "Avoid faces, vehicle registration numbers and private property details."
      ]
    },
    {
      "id": "ownership",
      "title": "Confirm ownership and work order",
      "items": [
        "Check whether the road is municipal, district, State or national.",
        "Look for an authority-published work notice or work-order reference.",
        "Treat contractor names and community posts as unverified until confirmed."
      ]
    },
    {
      "id": "followup",
      "title": "Use an official reporting route",
      "items": [
        "Submit independently through the responsible authority's published channel.",
        "Keep any official acknowledgement privately.",
        "Do not treat this local reference as a government complaint number."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "Road ownership is unclear",
      "guidance": "Check the municipal or district road register and the work notice. If still uncertain, ask the local body to identify the road-owning agency; do not send the report to an assumed contractor."
    },
    {
      "title": "A similar report already exists",
      "guidance": "Compare location, observation date and hazard description. Add new information through the authority's existing reference if possible rather than creating duplicate complaints."
    },
    {
      "title": "A worksite notice says the road has reopened",
      "guidance": "A notice may be outdated or refer to a different segment. Do not enter the site to verify; report the discrepancy from a safe public location and cite the notice date."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover the relevant department; this is not a local road-ownership lookup."
    },
    {
      "label": "CPGRAMS",
      "url": "https://pgportal.gov.in/",
      "note": "Use only when the responsible matter falls within Central Government jurisdiction."
    }
  ],
  "exportName": "roadwork-hazard-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"roadwork",
    "tabLabel":"Worksite notice and ownership review",
    "title":"Roadwork and excavation notice review",
    "description":"Review authority-published worksite notices, road ownership, freshness and withdrawal/reopening history before preparing a safe report.",
    "boundary":"Do not approach, enter, touch or inspect a worksite. This tool cannot determine site safety. A reopening notice is not a safety assessment. Sample records are synthetic.",
    "formTitle":"Add an authority-published worksite notice",
    "recordsHeading":"Local roadwork notice register",
    "searchPlaceholder":"Search road segment, work type or work-order reference",
    "draftTitle":"Roadwork and excavation hazard preparation note",
    "exportName":"roadwork-notice-register.csv",
    "draftName":"roadwork-hazard-preparation.txt",
    "titleField":"noticeTitle","areaField":"roadSegment","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":14,"initialStatus":"draft",
    "statuses":["draft","source-check","authority-review","published","suspended","reopened","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["authority-review","unverified"],"authority-review":["published","suspended","withdrawn"],"published":["suspended","reopened","withdrawn"],"suspended":["source-check","withdrawn"],"reopened":["authority-review","withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Notice records","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn","reopened":"Reopening notices"},
    "duplicateKeys":["roadSegment","workType","observedDate"],
    "exportFields":["localReference","roadSegment","workType","roadOwner","noticeTitle","workOrderReference","noticeStatus","observedDate","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"roadSegment","label":"Broad public road segment / ward","type":"text","required":true,"maxLength":120},
      {"name":"workType","label":"Worksite notice type","type":"select","required":true,"options":["Road excavation notice","Pedestrian access notice","Utility excavation notice"]},
      {"name":"roadOwner","label":"Road / utility owner (must be confirmed)","type":"select","required":true,"options":["Municipality","State PWD","National highway authority","Utility owner","Not confirmed"]},
      {"name":"noticeTitle","label":"Official notice title","type":"text","required":true,"maxLength":120},
      {"name":"workOrderReference","label":"Public work-order reference","type":"text","required":false,"maxLength":80},
      {"name":"noticeStatus","label":"Status stated by the authority","type":"select","required":true,"options":["active","suspended","reopened","withdrawn","unknown"]},
      {"name":"observedDate","label":"Date observed","type":"date","required":true},
      {"name":"safeObservation","label":"What is visible from a safe public place?","type":"textarea","required":true,"maxLength":240},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":true,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":true},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","authority-review","published","suspended","reopened","withdrawn","unverified"]}
    ],
    "initialRecords":roadworkFixtures,
    "disclaimer":"Local records only. No worksite inspection, emergency dispatch or official complaint submission occurs."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
