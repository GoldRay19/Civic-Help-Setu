import * as domainRules from '../../features/nsoc26-8133-cremation/domainRules.js';
import { cremationFixtures } from '../../features/nsoc26-8133-cremation/domainFixtures.js';
export default {
  id: '8133-emergency-public-cremation-burial-facility-disruption-complaint-workflow',
  title: '[NSOC26][level3][feature] Emergency public cremation and burial facility disruption complaint workflow',
  summary: 'Prepare a respectful, privacy-safe report about public cremation or burial facility disruptions, including published service interruptions, accessibility gaps and unclear municipal arrangements. Route concerns to the responsible local authority without exposing family details.',
  focus: 'Includes an issue-specific reporting workflow, source-backed notice register, freshness labels, privacy checks, authority routing, readiness checklist and session-only exports.',
  jurisdictionNote: 'Confirm the responsible public facility owner, municipal body, regulator or district authority from a current official source. Do not infer local availability or authorisation.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8133,
  "displayTitle": "Emergency public cremation and burial facility disruption complaint workflow",
  "description": "Prepare a respectful, privacy-safe report about public cremation or burial facility disruptions, including published service interruptions, accessibility gaps and unclear municipal arrangements. Route concerns to the responsible local authority without exposing family details.",
  "safetyNotice": "Do not enter names of deceased persons, family members, phone numbers, addresses, medical details or funeral documentation. Do not publish photographs of people or private ceremonies. For immediate medical or safety emergencies, use the appropriate emergency channel directly; this tool is not a booking or emergency service.",
  "reportHeading": "Public facility disruption enquiry",
  "reportFields": [
    {
      "name": "area",
      "label": "Public facility name or general locality",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "facilityType",
      "label": "Facility type",
      "type": "select",
      "required": true,
      "maxLength": 100,
      "options": [
        "Public cremation facility",
        "Public burial ground / cemetery",
        "Municipal funeral service facility",
        "Other / not confirmed"
      ]
    },
    {
      "name": "disruptionType",
      "label": "Observed service disruption",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Published temporary closure",
        "Access or accessibility issue",
        "Public service interruption",
        "Operating instructions unclear",
        "Notice appears outdated or conflicting",
        "Other / uncertain"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date observed / notice date",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive description (no family or deceased-person details)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "noticeReference",
      "label": "Published municipal notice reference (if known)",
      "type": "text",
      "required": false,
      "maxLength": 100
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official facility notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Facility / municipal area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing municipal / district authority",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "sourceUrl",
      "label": "Official notice URL",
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
      "label": "Published facility state",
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
    "Use only public notices and general facility information; do not publish family or deceased-person records.",
    "Do not enter restricted facility areas or photograph private ceremonies to document a disruption.",
    "Confirm current arrangements with the facility-owning municipal or district authority.",
    "Use emergency services directly for immediate safety or medical emergencies."
  ],
  "authorityRoutes": [
    {
      "role": "Municipal cremation / cemetery department",
      "when": "The facility is owned or operated by the urban local body.",
      "confirm": "The municipal facility register, current public notice and official grievance channel."
    },
    {
      "role": "District administration",
      "when": "The disruption affects multiple facilities or is part of a district emergency response.",
      "confirm": "The district order and designated department responsible for public arrangements."
    },
    {
      "role": "Public health department",
      "when": "The issue relates to a published public-health direction or facility sanitation requirement.",
      "confirm": "The current public-health order and the department's role in the facility matter."
    },
    {
      "role": "Facility-owning authority",
      "when": "The facility is operated by a different public agency or statutory body.",
      "confirm": "Ownership and service responsibility from an official facility directory."
    }
  ],
  "checklistGroups": [
    {
      "id": "facility",
      "title": "Identify the public facility",
      "items": [
        "Use a public facility name or general locality only.",
        "Confirm whether the facility is municipal, district or another public body's responsibility.",
        "Check the latest official notice and its publication date."
      ]
    },
    {
      "id": "privacy",
      "title": "Protect family privacy",
      "items": [
        "Do not enter names of deceased persons or family members.",
        "Do not include private addresses, phone numbers or medical details.",
        "Do not publish photographs of ceremonies or identifiable visitors."
      ]
    },
    {
      "id": "notice",
      "title": "Check the disruption notice",
      "items": [
        "Compare the notice status with later corrections or reopening notices.",
        "Record the source URL and last-checked date.",
        "Label uncertain operating status as unknown rather than assuming availability."
      ]
    },
    {
      "id": "followup",
      "title": "Use the responsible authority",
      "items": [
        "Contact the facility-owning authority through its published channel.",
        "Keep any official acknowledgement privately.",
        "Do not treat this local preparation reference as a booking or complaint number."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "Two notices show different operating arrangements",
      "guidance": "Compare issuer, publication time and facility scope. Ask the facility-owning authority to confirm the current arrangement; do not infer opening hours."
    },
    {
      "title": "The facility is temporarily inaccessible",
      "guidance": "Report the access issue to the municipal or facility-owning authority. Do not direct families to an unverified alternative facility."
    },
    {
      "title": "A report includes family or deceased-person details",
      "guidance": "Remove those details from the public preparation note. Use a confidential official channel if the authority requires case-specific information."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover municipal and district public services; confirm local facility ownership."
    },
    {
      "label": "National Portal of India",
      "url": "https://www.india.gov.in/",
      "note": "Locate official State/UT and local government department websites."
    }
  ],
  "exportName": "public-facility-disruption-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"cremation-disruption",
    "tabLabel":"Public facility disruption tracker",
    "title":"Public cremation and burial facility disruption tracker",
    "description":"Prepare a respectful, privacy-safe report about public facility access, service interruptions, published closure notices or unclear public arrangements.",
    "boundary":"Do not collect names or personal details about a deceased person or family. This tool does not book a facility, assess eligibility, publish operating hours or change municipal arrangements.",
    "formTitle":"Add a public facility notice reference",
    "recordsHeading":"Local facility disruption register",
    "searchPlaceholder":"Search district, facility type or disruption",
    "draftTitle":"Public cremation/burial facility disruption note",
    "exportName":"public-facility-disruption-register.csv",
    "draftName":"public-facility-disruption-note.txt",
    "titleField":"facilityType","areaField":"district","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":30,"initialStatus":"draft",
    "statuses":["draft","source-check","authority-review","public-notice","service-restored","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["authority-review","unverified"],"authority-review":["public-notice","service-restored","withdrawn"],"public-notice":["service-restored","withdrawn"],"service-restored":["withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Facility records","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","facilityType","disruptionType","serviceDate"],
    "exportFields":["localReference","district","facilityType","disruptionType","serviceDate","authority","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"facilityType","label":"Public facility type","type":"select","required":true,"options":["Public cremation facility","Public burial ground"]},
      {"name":"disruptionType","label":"Public service disruption","type":"select","required":true,"options":["Public water or sanitation service interruption","Published service closure notice","Accessibility information unavailable","Public fee information unclear"]},
      {"name":"serviceDate","label":"Date observed / notice date","type":"date","required":true},
      {"name":"authority","label":"Responsible local authority category/name","type":"text","required":true,"maxLength":120},
      {"name":"publicSummary","label":"Neutral public service summary","type":"textarea","required":true,"maxLength":240},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":true,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":true},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","authority-review","public-notice","service-restored","withdrawn","unverified"]}
    ],
    "initialRecords":cremationFixtures,
    "disclaimer":"This is a local preparation aid. No family details are requested and no booking, complaint or municipal service change is submitted."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
