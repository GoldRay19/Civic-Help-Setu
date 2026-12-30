import * as domainRules from '../../features/nsoc26-8123-housing/domainRules.js';
import { housingFixtures } from '../../features/nsoc26-8123-housing/domainFixtures.js';
export default {
  id: '8123-emergency-public-housing-habitability-inspection-temporary-accommodation-referral',
  title: '[NSOC26][level3][feature] Emergency public housing habitability inspection and temporary accommodation referral guide',
  summary: 'Help residents find official inspection, disaster housing support, temporary accommodation and rehabilitation routes after a disaster or serious building-service failure, without attempting to assess structural safety from photographs.',
  focus: 'Includes issue-specific passenger / housing report preparation, source-backed notice register, freshness labels, authority routing, safety checklists and session-only exports.',
  jurisdictionNote: 'Confirm the competent public housing, municipal building or transport operator authority for the exact locality and service. No live safety, fare, refund or availability decision is supplied.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8123,
  "displayTitle": "Emergency public housing habitability inspection and temporary accommodation referral guide",
  "description": "Help residents find official inspection, disaster housing support, temporary accommodation and rehabilitation routes after a disaster or serious building-service failure, without attempting to assess structural safety from photographs.",
  "safetyNotice": "Do not enter a building or room that authorities have restricted or advised residents to leave. Follow official evacuation instructions. This tool cannot determine whether a building is safe or unsafe and does not assess photographs. Use emergency services directly for immediate danger.",
  "reportHeading": "Housing inspection / temporary accommodation enquiry",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate locality / public housing area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "housingType",
      "label": "Housing context",
      "type": "select",
      "required": true,
      "maxLength": 100,
      "options": [
        "Public housing",
        "Rental accommodation",
        "Owner-occupied home",
        "Temporary / relief housing",
        "Other / not known"
      ]
    },
    {
      "name": "concernType",
      "label": "Support needed",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Official habitability inspection request",
        "Temporary accommodation information",
        "Disaster housing relief / rehabilitation",
        "Repair responsibility unclear",
        "Tenant / owner assistance or appeal",
        "Other / uncertain"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date of incident / notice",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive description (no private address or identity details)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "publicNoticeRef",
      "label": "Published order / inspection reference (optional)",
      "type": "text",
      "required": false,
      "maxLength": 100
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official housing / inspection notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "District / locality covered",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing housing / municipal / disaster authority",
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
      "label": "Published process state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "inspection-scheduled",
        "support-open",
        "closed",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Follow official evacuation and restricted-entry instructions; do not re-enter to collect photographs or belongings.",
    "Do not use this tool or uploaded images to judge structural safety.",
    "For immediate danger, contact the appropriate emergency service or local authority directly.",
    "Use only a general locality in this public preparation note; do not enter a private home address or family details."
  ],
  "authorityRoutes": [
    {
      "role": "Municipal building / engineering authority",
      "when": "The issue concerns a municipal building, local building inspection or public housing facility.",
      "confirm": "The municipal building authority, current inspection request process and any restricted-entry order."
    },
    {
      "role": "District Disaster Management Authority",
      "when": "The housing damage or temporary accommodation need follows a declared or managed disaster response.",
      "confirm": "The district relief order, authorised temporary accommodation information and official eligibility instructions."
    },
    {
      "role": "State / UT housing department",
      "when": "The concern relates to a public housing programme, rehabilitation or State housing assistance.",
      "confirm": "The current scheme notification, housing board / department and published appeal route."
    },
    {
      "role": "Legal Services Authority",
      "when": "A tenant, owner or displaced resident needs legal aid information about a housing or relief dispute.",
      "confirm": "The district legal services authority and current eligibility / application process."
    }
  ],
  "checklistGroups": [
    {
      "id": "safety",
      "title": "Follow immediate safety instructions",
      "items": [
        "Follow any official evacuation or restricted-entry order.",
        "Do not enter a damaged building to inspect or photograph it.",
        "Use emergency channels directly for immediate danger."
      ]
    },
    {
      "id": "inspection",
      "title": "Prepare an inspection request",
      "items": [
        "Record the general locality and date of the incident.",
        "Identify the municipal or other building-owning authority.",
        "Ask for a professional inspection; do not self-certify habitability."
      ]
    },
    {
      "id": "accommodation",
      "title": "Check temporary accommodation routes",
      "items": [
        "Use only officially published relief accommodation information.",
        "Confirm district coverage and any eligibility requirements from the authority.",
        "Do not rely on informal accommodation offers or unverified addresses."
      ]
    },
    {
      "id": "rights",
      "title": "Check housing and legal support",
      "items": [
        "Separate owner, tenant and public-housing programme responsibilities.",
        "Check the published repair, appeal or rehabilitation process.",
        "Keep personal tenancy, identity and case documents private."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "A photograph appears to show structural damage",
      "guidance": "The platform cannot assess structural safety. Stay away from the building and request an inspection from the competent municipal or engineering authority."
    },
    {
      "title": "Temporary accommodation details are not published",
      "guidance": "Show the service as unavailable or unknown and ask the district disaster authority for current instructions. Do not invent a shelter location."
    },
    {
      "title": "Tenant and owner responsibilities are disputed",
      "guidance": "Confirm the applicable housing and tenancy rules through the responsible department or legal services authority. Do not assume one party is responsible without the governing process."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Disaster Management Authority",
      "url": "https://ndma.gov.in/",
      "note": "National disaster guidance; local evacuation and relief instructions come from competent State / district authorities."
    },
    {
      "label": "National Legal Services Authority",
      "url": "https://nalsa.gov.in/",
      "note": "Official legal aid information; district legal services authority details must be confirmed."
    }
  ],
  "exportName": "housing-inspection-accommodation-enquiry",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"housing-habitability",
    "tabLabel":"Housing inspection and referral",
    "title":"Emergency public housing habitability inspection and temporary accommodation referral",
    "description":"Prepare a broad-area report about publicly observable housing service concerns and identify the competent inspection or accommodation referral authority.",
    "boundary":"This tool does not certify a dwelling as safe or unsafe, perform a structural inspection, assess tenancy rights or guarantee temporary accommodation. Do not enter or test a potentially unsafe structure.",
    "formTitle":"Prepare a non-identifying housing concern",
    "recordsHeading":"Local housing inspection register",
    "searchPlaceholder":"Search district, housing type or public-area issue",
    "draftTitle":"Housing inspection and temporary accommodation preparation note",
    "exportName":"housing-inspection-register.csv",
    "draftName":"housing-inspection-referral-note.txt",
    "titleField":"housingType","areaField":"area","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":30,"initialStatus":"draft",
    "statuses":["draft","observation-recorded","authority-review","inspection-requested","temporary-accommodation-referral","inspected","withdrawn","unverified"],
    "transitions":{"draft":["observation-recorded","unverified"],"observation-recorded":["authority-review","withdrawn"],"authority-review":["inspection-requested","temporary-accommodation-referral","withdrawn"],"inspection-requested":["inspected","withdrawn"],"temporary-accommodation-referral":["withdrawn"],"inspected":["withdrawn"],"unverified":["authority-review"],"withdrawn":[]},
    "metricLabels":{"total":"Local reports","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","area","housingType","visibleIssue","observedDate"],
    "exportFields":["localReference","district","area","housingType","visibleIssue","inspectionRequestType","observedDate","authority","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"area","label":"Public housing area / block","type":"text","required":true,"maxLength":120},
      {"name":"housingType","label":"Public housing type","type":"select","required":true,"options":["Public housing complex","Public rental housing","Temporary accommodation facility"]},
      {"name":"visibleIssue","label":"Public-area observation","type":"textarea","required":true,"maxLength":240},
      {"name":"inspectionRequestType","label":"Inspection / referral enquiry type","type":"select","required":true,"options":["Public-area habitability inspection enquiry","Public-area repair/inspection enquiry","Published inspection notice","Temporary accommodation referral"]},
      {"name":"observedDate","label":"Date observed","type":"date","required":true},
      {"name":"authority","label":"Responsible public authority","type":"text","required":false,"maxLength":120},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","observation-recorded","authority-review","inspection-requested","temporary-accommodation-referral","inspected","withdrawn","unverified"]}
    ],
    "initialRecords":housingFixtures,
    "disclaimer":"Do not include home addresses or tenant details. This page does not inspect a dwelling or approve temporary accommodation."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
