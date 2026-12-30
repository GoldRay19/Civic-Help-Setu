import * as domainRules from '../../features/nsoc26-8134-shelter/domainRules.js';
import { shelterGapFixtures } from '../../features/nsoc26-8134-shelter/domainFixtures.js';
export default {
  id: '8134-emergency-shelter-overcrowding-service-gap-authority-escalation',
  title: '[NSOC26][level3][feature] Public emergency shelter overcrowding and service gap authority escalation guide',
  summary: 'Prepare a privacy-safe report about publicly observable shelter service gaps such as inaccessible sanitation, unclear registration guidance or a reported closure. Community reports remain unverified until reviewed by an authorised agency.',
  focus: 'Includes a dedicated local service enquiry, source-backed notice register, freshness labels, safeguarding checks, authority routing, readiness checklist and session-only exports.',
  jurisdictionNote: 'Confirm the responsible State/UT, district and statutory child-welfare or shelter authority from a current official source. No local provider or live service availability is presumed.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8134,
  "displayTitle": "Public emergency shelter overcrowding and service gap authority escalation guide",
  "description": "Prepare a privacy-safe report about publicly observable shelter service gaps such as inaccessible sanitation, unclear registration guidance or a reported closure. Community reports remain unverified until reviewed by an authorised agency.",
  "safetyNotice": "Do not publish shelter occupancy estimates, resident identities, protected shelter locations or security arrangements. Do not enter restricted areas or confront shelter staff. This tool cannot measure capacity, confirm occupancy or determine whether a shelter is safe.",
  "reportHeading": "Shelter service gap report",
  "reportFields": [
    {
      "name": "area",
      "label": "Publicly announced shelter area / district",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "serviceGap",
      "label": "Observed service gap",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Accessible sanitation unavailable",
        "Registration instructions unclear",
        "Publicly announced facility closure",
        "Drinking water / essential service gap",
        "Accessibility support unclear",
        "Other / not sure"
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
      "name": "facilityReference",
      "label": "Public facility name / notice reference (if published)",
      "type": "text",
      "required": false,
      "maxLength": 120
    },
    {
      "name": "description",
      "label": "Non-sensitive observation (no resident details or occupancy count)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official shelter notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Published district / locality",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing district / shelter authority",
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
        "active",
        "closed",
        "reopened",
        "corrected",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Do not publish resident counts, room layouts, protected locations or security arrangements.",
    "Do not enter a restricted shelter area or photograph residents to document a concern.",
    "Use the district's published emergency or relief channel for immediate safety concerns.",
    "Treat a resident or community report as unverified until the responsible agency confirms it."
  ],
  "authorityRoutes": [
    {
      "role": "District Disaster Management Authority",
      "when": "The shelter is part of a district disaster response or relief operation.",
      "confirm": "The current district order, public shelter notice and designated grievance channel."
    },
    {
      "role": "Shelter-owning department / agency",
      "when": "The facility is operated by a municipal, welfare, housing or other public department.",
      "confirm": "The department responsible for the facility and the current public service notice."
    },
    {
      "role": "Municipal / local body",
      "when": "The concern relates to sanitation, water, accessibility or local public services at a municipal shelter.",
      "confirm": "Ward or zone jurisdiction and the municipal complaint process."
    },
    {
      "role": "Disability / social welfare authority",
      "when": "The reported gap concerns access, reasonable accommodation or support for residents with disabilities.",
      "confirm": "The current district welfare office and published accessibility support route."
    }
  ],
  "checklistGroups": [
    {
      "id": "privacy",
      "title": "Protect shelter residents",
      "items": [
        "Do not record or publish occupancy counts or resident identities.",
        "Do not share precise protected shelter locations or security details.",
        "Do not include photographs of residents or personal belongings."
      ]
    },
    {
      "id": "observation",
      "title": "Describe only observable service gaps",
      "items": [
        "Use a publicly announced facility name or general locality.",
        "Record the date and type of service gap without estimating capacity.",
        "Separate direct observation from hearsay or forwarded claims."
      ]
    },
    {
      "id": "verification",
      "title": "Check authority status",
      "items": [
        "Find the latest district or facility-owning department notice.",
        "Check whether a closure or reopening notice supersedes an earlier update.",
        "Label community reports unverified until an authorised agency reviews them."
      ]
    },
    {
      "id": "escalation",
      "title": "Escalate through the responsible agency",
      "items": [
        "Use the official district relief or facility complaint route.",
        "Keep any acknowledgement privately; this page does not create an agency case.",
        "Do not confront staff or enter restricted shelter areas."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "A community report alleges overcrowding",
      "guidance": "Do not repeat occupancy estimates as facts. Record only the general service concern and refer it to the district authority for an authorised capacity and safety assessment."
    },
    {
      "title": "A shelter appears closed but no notice exists",
      "guidance": "Mark the status unknown and ask the responsible district or facility-owning department to confirm. Do not direct residents to an unverified alternative."
    },
    {
      "title": "A service gap report includes resident photographs",
      "guidance": "Do not upload or republish the images. Remove identifying material and use the authority's confidential complaint channel if evidence is required."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "National Disaster Management Authority",
      "url": "https://ndma.gov.in/",
      "note": "National disaster-management guidance; local shelter operation is determined by the competent State/district authority."
    },
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover State and district relief services."
    }
  ],
  "exportName": "shelter-service-gap-report",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"shelter-gap",
    "tabLabel":"Shelter service-gap escalation",
    "title":"Emergency shelter service-gap reporting and authority escalation",
    "description":"Prepare a report about publicly observable service gaps such as inaccessible sanitation, unclear registration instructions or a published closure notice.",
    "boundary":"Community observations remain unverified until an authorised agency reviews them. Do not publish occupancy estimates, room/bed counts, shelter security details or sensitive shelter locations.",
    "formTitle":"Prepare a non-sensitive service-gap record",
    "recordsHeading":"Local shelter gap register",
    "searchPlaceholder":"Search district, facility type or service gap",
    "draftTitle":"Emergency shelter service-gap preparation note",
    "exportName":"shelter-service-gap-register.csv",
    "draftName":"shelter-service-gap-note.txt",
    "titleField":"gapCategory","areaField":"district","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":14,"initialStatus":"community-reported",
    "statuses":["draft","community-reported","authority-review","verified-update","withdrawn","unverified"],
    "transitions":{"draft":["community-reported","unverified"],"community-reported":["authority-review","withdrawn"],"authority-review":["verified-update","withdrawn"],"verified-update":["withdrawn"],"unverified":["authority-review"],"withdrawn":[]},
    "metricLabels":{"total":"Local reports","unverified":"Unverified reports","stale":"Stale source records","awaitingAuthority":"Awaiting review","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","facilityType","gapCategory","observationDate"],
    "exportFields":["localReference","district","facilityType","gapCategory","accessImpact","observationDate","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"facilityType","label":"Public facility type","type":"select","required":true,"options":["Public emergency shelter","Temporary relief centre"]},
      {"name":"gapCategory","label":"Observable service gap","type":"select","required":true,"options":["Accessible sanitation unavailable","Registration instructions unclear","Published closure notice needs review"]},
      {"name":"accessImpact","label":"Non-sensitive access impact","type":"textarea","required":true,"maxLength":180},
      {"name":"observationDate","label":"Date observed","type":"date","required":true},
      {"name":"publicSummary","label":"Neutral public summary","type":"textarea","required":true,"maxLength":250},
      {"name":"sourceUrl","label":"Official source URL, if available","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","community-reported","authority-review","verified-update","withdrawn","unverified"]}
    ],
    "initialRecords":shelterGapFixtures,
    "disclaimer":"No occupancy or security information is collected. Community reports are unverified until reviewed by an authorised agency. No report is submitted."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
