import * as domainRules from '../../features/nsoc26-8124-ferry/domainRules.js';
import { ferryFixtures } from '../../features/nsoc26-8124-ferry/domainFixtures.js';
export default {
  id: '8124-public-emergency-ferry-river-crossing-suspension-notice-directory',
  title: '[NSOC26][level3][feature] Public emergency ferry and river crossing suspension notice directory',
  summary: 'Provide a source-backed directory for official ferry and river-crossing suspension, reopening, passenger-safety and alternate public-service notices during floods or severe weather, with route and operator filters.',
  focus: 'Includes issue-specific report preparation, source-backed work / route notice register, freshness labels, authority routing, safety checklists and session-only exports.',
  jurisdictionNote: 'The responsible public asset owner, ferry operator or district authority must be confirmed from a current official notice. This workspace does not supply live operational status or alternate route availability.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8124,
  "displayTitle": "Public emergency ferry and river crossing suspension notice directory",
  "description": "Provide a source-backed directory for official ferry and river-crossing suspension, reopening, passenger-safety and alternate public-service notices during floods or severe weather, with route and operator filters.",
  "safetyNotice": "Do not approach flooded riverbanks, attempt an unofficial crossing, board an unverified vessel or rely on community posts for operating status. Use only authority-published suspension and reopening notices. This tool does not provide live vessel tracking or guarantee an alternate crossing.",
  "reportHeading": "Ferry / river crossing notice enquiry",
  "reportFields": [
    {
      "name": "area",
      "label": "River / crossing / locality",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "route",
      "label": "Published ferry route or crossing name",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "operator",
      "label": "Official operator (if published)",
      "type": "text",
      "required": false,
      "maxLength": 120
    },
    {
      "name": "noticeType",
      "label": "Notice concern",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Suspension notice unclear",
        "Reopening notice needs confirmation",
        "Conflicting operator notices",
        "Accessibility information missing",
        "Alternate public service not listed",
        "Other / uncertain"
      ]
    },
    {
      "name": "observedDate",
      "label": "Notice date / last checked date",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive question about the published notice",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official ferry / crossing notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "River / district / crossing coverage",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing ferry operator / district authority",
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
      "label": "Published route state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "suspended",
        "reopened",
        "planned",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Do not attempt a river crossing when an official suspension is in effect or status is unknown.",
    "Do not use unofficial boats, temporary crossings or routes suggested only by social-media posts.",
    "Follow local disaster-management and ferry-operator instructions; keep away from flooded banks and restricted landing areas.",
    "For immediate danger, use the relevant emergency response channel directly."
  ],
  "authorityRoutes": [
    {
      "role": "Ferry / water transport operator",
      "when": "The route is operated by a public ferry or inland water transport agency.",
      "confirm": "The operator's current suspension / reopening notice and passenger information channel."
    },
    {
      "role": "District disaster management authority",
      "when": "A suspension is related to flood, severe weather or an emergency order.",
      "confirm": "The district order, affected crossing area and any official alternate public service notice."
    },
    {
      "role": "Inland water transport / State transport department",
      "when": "The route is part of a State or regional inland water transport service.",
      "confirm": "The competent department and the official route/operator directory."
    },
    {
      "role": "Local administration / police",
      "when": "A crossing closure or restricted landing area is part of a local safety order.",
      "confirm": "The published order and any permitted public access instructions."
    }
  ],
  "checklistGroups": [
    {
      "id": "notice",
      "title": "Verify the route notice",
      "items": [
        "Record the route name, operator, issuing authority and publication timestamp.",
        "Check whether a later notice supersedes the suspension or reopening notice.",
        "Do not infer operating status from a community post or old timetable."
      ]
    },
    {
      "id": "scope",
      "title": "Check route and operator overlap",
      "items": [
        "Confirm the exact crossing and operator; neighbouring routes may have different status.",
        "Check whether the notice applies to passengers, vehicles or both.",
        "Do not assume another operator's route is an approved alternative."
      ]
    },
    {
      "id": "access",
      "title": "Check passenger accessibility",
      "items": [
        "Use only published accessibility and passenger guidance.",
        "Confirm whether the official notice describes an alternate public service.",
        "Do not infer that an alternate crossing is operating if no official notice exists."
      ]
    },
    {
      "id": "offline",
      "title": "Keep safe offline information",
      "items": [
        "Save the official notice source and timestamp for offline reference where possible.",
        "Follow district emergency instructions if connectivity is unavailable.",
        "Do not use unofficial crossings when a route is suspended or unknown."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "Two operators publish conflicting route statuses",
      "guidance": "Compare the exact crossing, issuing authority and publication time. Ask the competent district or transport authority to confirm; do not assume one operator's notice covers the other."
    },
    {
      "title": "A reopening notice is older than a later weather warning",
      "guidance": "Treat the current status as uncertain until the competent authority confirms it. Do not travel based only on the older reopening notice."
    },
    {
      "title": "No alternate crossing is listed",
      "guidance": "Do not suggest an unofficial route. Use district administration or the operator's published passenger information channel for current instructions."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover State transport and inland waterway services."
    },
    {
      "label": "National Disaster Management Authority",
      "url": "https://ndma.gov.in/",
      "note": "National disaster guidance; local crossing orders are issued by competent State / district authorities."
    }
  ],
  "exportName": "ferry-crossing-notice-enquiry",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"ferry-crossing",
    "tabLabel":"Ferry and river crossing notices",
    "title":"Public ferry and river crossing suspension notice directory",
    "description":"Review authority-published route suspensions, reopening notices, crossing points and source freshness without recommending unofficial alternatives.",
    "boundary":"Do not use unofficial boats, unmarked landings or unsafe alternative crossings. A reopening notice does not establish current navigability or safety. No live vessel feed is connected.",
    "formTitle":"Add a public ferry notice",
    "recordsHeading":"Local ferry notice register",
    "searchPlaceholder":"Search route, crossing point or operator",
    "draftTitle":"Ferry suspension notice review",
    "exportName":"ferry-crossing-notice-register.csv",
    "draftName":"ferry-crossing-notice-note.txt",
    "titleField":"routeName","areaField":"district","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":3,"initialStatus":"draft",
    "statuses":["draft","source-check","authority-review","suspended","reopened","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["authority-review","unverified"],"authority-review":["suspended","reopened","withdrawn"],"suspended":["reopened","withdrawn"],"reopened":["suspended","withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Route notices","stale":"Stale notices","unverified":"Unverified","suspended":"Suspended","reopened":"Reopening notices"},
    "duplicateKeys":["district","routeName","crossingPoint","noticePublishedAt"],
    "exportFields":["localReference","district","routeName","operator","crossingPoint","noticeType","noticePublishedAt","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad river area","type":"text","required":true,"maxLength":100},
      {"name":"routeName","label":"Public ferry route name","type":"text","required":true,"maxLength":120},
      {"name":"operator","label":"Operator as named by authority","type":"text","required":true,"maxLength":120},
      {"name":"crossingPoint","label":"Public crossing / landing point","type":"text","required":true,"maxLength":120},
      {"name":"noticeType","label":"Notice type","type":"select","required":true,"options":["Temporary suspension notice","Reopening notice","Community suspension report"]},
      {"name":"noticePublishedAt","label":"Notice publication / observation date","type":"date","required":true},
      {"name":"publicSummary","label":"Neutral notice summary","type":"textarea","required":true,"maxLength":240},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","authority-review","suspended","reopened","withdrawn","unverified"]}
    ],
    "initialRecords":ferryFixtures,
    "disclaimer":"No vessel tracking, crossing clearance or safety assessment is provided. Check current instructions from the ferry/river authority."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
