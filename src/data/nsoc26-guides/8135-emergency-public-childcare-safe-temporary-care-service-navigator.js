import * as domainRules from '../../features/nsoc26-8135-childcare/domainRules.js';
import { childcareFixtures } from '../../features/nsoc26-8135-childcare/domainFixtures.js';
export default {
  id: '8135-emergency-public-childcare-safe-temporary-care-service-navigator',
  title: '[NSOC26][level3][feature] Emergency public childcare and safe temporary care service navigator',
  summary: 'Help residents identify and verify officially announced temporary childcare, child protection and family support services during disasters or major disruptions, with district routing and safeguarding checks.',
  focus: 'Includes a dedicated local service enquiry, source-backed notice register, freshness labels, safeguarding checks, authority routing, readiness checklist and session-only exports.',
  jurisdictionNote: 'Confirm the responsible State/UT, district and statutory child-welfare or shelter authority from a current official source. No local provider or live service availability is presumed.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8135,
  "displayTitle": "Emergency public childcare and safe temporary care service navigator",
  "description": "Help residents identify and verify officially announced temporary childcare, child protection and family support services during disasters or major disruptions, with district routing and safeguarding checks.",
  "safetyNotice": "Do not enter children's names, photographs, school identifiers, addresses, case histories or health information. Do not rely on informal offers or unverified providers. If a child is in immediate danger, contact the appropriate emergency or child-protection authority directly; this page is not a placement service.",
  "reportHeading": "Temporary care service enquiry",
  "reportFields": [
    {
      "name": "area",
      "label": "District / block / locality (no home address)",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "serviceNeed",
      "label": "General service information needed",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Official temporary childcare availability",
        "Child protection / safeguarding referral",
        "Family support or reunification information",
        "Accessibility or language support",
        "Service notice appears outdated",
        "Other / not sure"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date of notice or enquiry",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "providerType",
      "label": "Provider category (if officially listed)",
      "type": "select",
      "required": false,
      "maxLength": 100,
      "options": [
        "Government-run service",
        "Authorised partner organisation",
        "District child protection service",
        "Not yet verified"
      ]
    },
    {
      "name": "description",
      "label": "Non-identifying question or service gap",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official service notice title",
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
      "label": "Issuing child welfare / district authority",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "sourceUrl",
      "label": "Official notice or directory URL",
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
        "unavailable",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Use only providers and facilities whose authorisation can be confirmed through the competent government authority.",
    "Do not publish child names, photographs, contact details, school identifiers, case information or precise shelter locations.",
    "Do not treat an informal social-media offer as an authorised temporary-care provider.",
    "Do not attempt to arrange an informal placement; use the district child-protection process."
  ],
  "authorityRoutes": [
    {
      "role": "District Child Protection Unit",
      "when": "A child-protection referral or district-level service coordination is needed.",
      "confirm": "The current district office and official referral procedure from the State child-protection directory."
    },
    {
      "role": "Child Welfare Committee",
      "when": "A formal child-protection matter requires the statutory child-welfare process.",
      "confirm": "The competent district committee and the procedure published by the State authority."
    },
    {
      "role": "State / UT Women and Child Development Department",
      "when": "The service directory, authorisation rules or temporary-care programme is issued at State level.",
      "confirm": "Current scheme instructions, approved provider status and service-area coverage."
    },
    {
      "role": "District disaster management authority",
      "when": "Temporary childcare or family support is part of an officially announced disaster response.",
      "confirm": "The current district relief order and designated child-safe service coordination channel."
    }
  ],
  "checklistGroups": [
    {
      "id": "authorisation",
      "title": "Verify provider authorisation",
      "items": [
        "Find the provider in a current government or district directory.",
        "Confirm the issuing authority and the provider's authorised service scope.",
        "Check the publication date and whether a later correction or withdrawal exists.",
        "Do not rely on a forwarded message or an informal placement offer."
      ]
    },
    {
      "id": "safeguarding",
      "title": "Protect children and families",
      "items": [
        "Do not enter or share child names, photos, school IDs or case histories.",
        "Do not publish exact temporary-care locations unless the authority has made them public for that purpose.",
        "Use only the official referral process for a child-protection concern."
      ]
    },
    {
      "id": "access",
      "title": "Check service access information",
      "items": [
        "Confirm district coverage, accessibility and language support from the authority.",
        "Do not assume a listed service has an available place today.",
        "Ask the responsible office how families should receive current availability information."
      ]
    },
    {
      "id": "followup",
      "title": "Use an official referral route",
      "items": [
        "Contact the district child-protection authority using its published channel.",
        "Keep private case references and acknowledgement details secure.",
        "Do not treat this local preparation reference as a child-protection case number."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "An informal provider offers immediate temporary care",
      "guidance": "Do not rely on the offer until the provider's authorisation and referral route are confirmed by the competent child-protection authority."
    },
    {
      "title": "A directory entry is old or has no review date",
      "guidance": "Mark the entry as stale or unknown and ask the issuing department to confirm whether the provider remains authorised and within scope."
    },
    {
      "title": "A family needs urgent safeguarding support",
      "guidance": "Use the appropriate emergency or statutory child-protection route directly. Do not publish case details in this public preparation workspace."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "Ministry of Women and Child Development",
      "url": "https://wcd.gov.in/",
      "note": "Official national policy and department starting point; district referral authority must be confirmed."
    },
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover current State and district child-welfare services."
    }
  ],
  "exportName": "temporary-childcare-service-enquiry",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"childcare",
    "tabLabel":"Temporary care service verification",
    "title":"Emergency temporary childcare and safe care service navigator",
    "description":"Review publicly announced temporary care and child-protection support information while checking provider authorisation and safeguarding details.",
    "boundary":"Only services confirmed by the competent child-protection or district authority may be treated as authorised. Do not submit child names, dates of birth, medical information, school records or case details. This tool does not place a child or make a safeguarding decision.",
    "formTitle":"Add an authority-published service listing",
    "recordsHeading":"Local temporary care service register",
    "searchPlaceholder":"Search district, provider or service type",
    "draftTitle":"Temporary childcare referral preparation",
    "exportName":"temporary-childcare-service-register.csv",
    "draftName":"temporary-childcare-referral-note.txt",
    "titleField":"providerName","areaField":"district","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":30,"initialStatus":"draft",
    "statuses":["draft","source-check","safeguarding-review","authority-confirmed","published","suspended","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["safeguarding-review","unverified"],"safeguarding-review":["authority-confirmed","suspended"],"authority-confirmed":["published","suspended","withdrawn"],"published":["suspended","withdrawn"],"suspended":["source-check","withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Service listings","unverified":"Unverified providers","stale":"Stale checks","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","providerName","serviceType"],
    "exportFields":["localReference","district","providerName","providerType","authorisation","serviceType","accessibility","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad service area","type":"text","required":true,"maxLength":100},
      {"name":"providerName","label":"Publicly named service provider","type":"text","required":true,"maxLength":140},
      {"name":"providerType","label":"Provider category","type":"select","required":true,"options":["Publicly announced service","Partner service","Government child protection service"]},
      {"name":"authorisation","label":"Provider authorisation state","type":"select","required":true,"options":["confirmed-by-authority","awaiting-confirmation","unverified","withdrawn"]},
      {"name":"serviceType","label":"Published service type","type":"text","required":true,"maxLength":120},
      {"name":"accessibility","label":"Published accessibility information","type":"textarea","required":false,"maxLength":200},
      {"name":"sourceUrl","label":"Official authority source URL","type":"url","required":true,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":true},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","safeguarding-review","authority-confirmed","published","suspended","withdrawn","unverified"]}
    ],
    "initialRecords":childcareFixtures,
    "disclaimer":"This workspace does not collect child-level information, does not match or place children and does not submit a referral. Verify every provider with the competent authority."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
