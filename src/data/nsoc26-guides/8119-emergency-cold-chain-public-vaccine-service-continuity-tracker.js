import * as domainRules from '../../features/nsoc26-8119-cold-chain/domainRules.js';
import { coldChainFixtures } from '../../features/nsoc26-8119-cold-chain/domainFixtures.js';
export default {
  id: '8119-emergency-cold-chain-public-vaccine-service-continuity-tracker',
  title: '[NSOC26][level3][feature] Emergency cold-chain disruption and public vaccine service continuity tracker',
  summary: 'Provide an official-notice and referral workflow for public vaccination service interruptions, affected sites and rescheduling guidance during power or transport disruption, without exposing sensitive stock or patient information.',
  focus: 'Includes public service continuity enquiry, official notice register, freshness labels, authority routing, safety checklist and session-only preparation exports.',
  jurisdictionNote: 'Confirm the competent building owner, district engineering authority or health department from a current official source. This workspace does not assess structural safety or vaccine stock usability.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8119,
  "displayTitle": "Emergency cold-chain disruption and public vaccine service continuity tracker",
  "description": "Provide an official-notice and referral workflow for public vaccination service interruptions, affected sites and rescheduling guidance during power or transport disruption, without exposing sensitive stock or patient information.",
  "safetyNotice": "Only authorised health officials determine whether vaccine stock remains usable. Do not inspect, handle, move, discard or make decisions about vaccine stock or cold-chain equipment. Do not enter patient identities, appointment IDs, health records or sensitive inventory details.",
  "reportHeading": "Public vaccination service continuity enquiry",
  "reportFields": [
    {
      "name": "area",
      "label": "District / locality / public service area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "serviceSite",
      "label": "Public vaccination site name (if published)",
      "type": "text",
      "required": false,
      "maxLength": 160
    },
    {
      "name": "disruptionType",
      "label": "Service continuity concern",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Vaccination session suspended",
        "Rescheduling instructions unclear",
        "Public site notice appears outdated",
        "Power / transport disruption notice",
        "Conflicting health department updates",
        "Other / uncertain"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date of notice / enquiry",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive service question (no patient or stock details)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "publicNoticeRef",
      "label": "Published health notice reference (optional)",
      "type": "text",
      "required": false,
      "maxLength": 100
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official vaccination service interruption notice",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Affected district / public site coverage",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing health department / authorised facility",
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
      "label": "Published service state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "scheduled",
        "suspended",
        "rescheduled",
        "restored",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Only authorised health officials determine whether cold-chain stock is usable; do not assess it yourself.",
    "Do not inspect, move, handle or discard vaccine stock or cold-chain equipment.",
    "Use official rescheduling instructions from the health department or vaccination facility.",
    "Do not publish patient names, appointment identifiers, health records or sensitive inventory details."
  ],
  "authorityRoutes": [
    {
      "role": "District Immunisation Officer / district health authority",
      "when": "A public vaccination session or district immunisation service is interrupted.",
      "confirm": "The district's current session notice, rescheduling process and official facility information."
    },
    {
      "role": "State / UT Health Department",
      "when": "The disruption or rescheduling guidance is issued at State level.",
      "confirm": "The latest State health circular and any district implementation update."
    },
    {
      "role": "Authorised vaccination facility",
      "when": "A resident needs confirmation of an appointment or local session change.",
      "confirm": "The facility's published contact route and official rescheduling instructions; do not share patient details in this workspace."
    },
    {
      "role": "District disaster / power coordination authority",
      "when": "A wider emergency disruption affects public health service continuity.",
      "confirm": "The official emergency coordination notice and health department's public guidance."
    }
  ],
  "checklistGroups": [
    {
      "id": "notice",
      "title": "Check the official service notice",
      "items": [
        "Record the issuing health authority and publication date.",
        "Confirm the affected district and public vaccination site.",
        "Check for a later rescheduling or restoration notice.",
        "Do not infer stock status from a service interruption notice."
      ]
    },
    {
      "id": "reschedule",
      "title": "Confirm public rescheduling steps",
      "items": [
        "Use the health department or facility's published instructions.",
        "Do not enter patient names or appointment identifiers in this page.",
        "Ask the facility to confirm the correct rescheduling route privately."
      ]
    },
    {
      "id": "privacy",
      "title": "Protect health information",
      "items": [
        "Do not publish patient identities, health records or appointment IDs.",
        "Do not share vaccine inventory, storage or security details.",
        "Keep personal medical and vaccination records private."
      ]
    },
    {
      "id": "authority",
      "title": "Respect authorised decisions",
      "items": [
        "Refer cold-chain or stock questions to authorised health officials.",
        "Do not handle or assess vaccine stock or equipment.",
        "Use official health department updates for public service continuity."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "A session is suspended but no rescheduling notice exists",
      "guidance": "Mark the public service status unknown and use the facility or district health department's official channel to confirm next steps. Do not invent a new session time."
    },
    {
      "title": "A community message claims vaccine stock was spoiled",
      "guidance": "Do not repeat the claim as fact. Only authorised health officials can determine stock usability; refer the question to the competent health authority."
    },
    {
      "title": "Two health notices show different session dates",
      "guidance": "Compare issuer, publication timestamp, district and facility scope. Ask the district health authority to confirm which notice is current."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "Ministry of Health and Family Welfare",
      "url": "https://mohfw.gov.in/",
      "note": "Official national health policy and public notices."
    },
    {
      "label": "National Health Mission",
      "url": "https://nhm.gov.in/",
      "note": "Official public health programme information; district session details must be confirmed locally."
    }
  ],
  "exportName": "public-vaccination-continuity-enquiry",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"cold-chain",
    "tabLabel":"Vaccine service continuity notices",
    "title":"Emergency cold-chain disruption and public vaccine service continuity tracker",
    "description":"Review authority-published public immunisation session changes, clinic continuity notices and official alternative service information without exposing cold-chain operations or patient records.",
    "boundary":"This tool does not assess vaccine storage, temperature excursions, viability, quality or clinical suitability. Do not enter patient details, batch IDs, stock quantities or cold-chain operational data.",
    "formTitle":"Add a public immunisation service notice",
    "recordsHeading":"Local vaccine service continuity register",
    "searchPlaceholder":"Search district, clinic area or service type",
    "draftTitle":"Public vaccine service continuity preparation note",
    "exportName":"vaccine-service-continuity-register.csv",
    "draftName":"vaccine-service-continuity-note.txt",
    "titleField":"serviceType","areaField":"clinicArea","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":7,"initialStatus":"draft",
    "statuses":["draft","source-check","authority-review","service-disrupted","alternative-published","restored","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["authority-review","unverified"],"authority-review":["service-disrupted","alternative-published","withdrawn"],"service-disrupted":["alternative-published","restored","withdrawn"],"alternative-published":["restored","withdrawn"],"restored":["withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Service notices","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","clinicArea","serviceType","serviceDate"],
    "exportFields":["localReference","district","clinicArea","serviceType","serviceDate","continuityStatus","alternativeService","authority","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"clinicArea","label":"Public clinic / health centre cluster","type":"text","required":true,"maxLength":120},
      {"name":"serviceType","label":"Public immunisation service","type":"select","required":true,"options":["Routine public immunisation session","Public vaccination session"]},
      {"name":"serviceDate","label":"Service / notice date","type":"date","required":true},
      {"name":"continuityStatus","label":"Status stated by authority","type":"select","required":true,"options":["Authority notice reports session change","Service interruption reported","Withdrawn notice","Unknown"]},
      {"name":"alternativeService","label":"Official alternative service, if published","type":"textarea","required":false,"maxLength":160},
      {"name":"publicSummary","label":"Neutral public service summary","type":"textarea","required":true,"maxLength":240},
      {"name":"authority","label":"Issuing health authority","type":"text","required":false,"maxLength":120},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","authority-review","service-disrupted","alternative-published","restored","withdrawn","unverified"]}
    ],
    "initialRecords":coldChainFixtures,
    "disclaimer":"No patient, batch, stock or temperature data is collected. The page does not assess vaccine viability or guarantee clinic availability."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
