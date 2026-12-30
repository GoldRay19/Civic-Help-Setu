import * as domainRules from '../../features/nsoc26-8117-fuel/domainRules.js';
import { fuelSupplyFixtures } from '../../features/nsoc26-8117-fuel/domainFixtures.js';
export default {
  id: '8117-emergency-fuel-supply-interruption-essential-service-priority-information-hub',
  title: '[NSOC26][level3][feature] Emergency fuel supply interruption and essential-service priority information hub',
  summary: 'Provide source-backed public information about official fuel supply interruption notices, affected service areas, authorised outlet updates and department grievance routes without inventing live availability.',
  focus: 'Includes an issue-specific information / complaint preparation workflow, official source register, freshness labels, authority routing, safety checklist and session-only exports.',
  jurisdictionNote: 'Confirm the responsible oil marketing company, authorised distributor, State / district authority or Ministry process from a current official source. No live fuel or LPG availability is supplied.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8117,
  "displayTitle": "Emergency fuel supply interruption and essential-service priority information hub",
  "description": "Provide source-backed public information about official fuel supply interruption notices, affected service areas, authorised outlet updates and department grievance routes without inventing live availability.",
  "safetyNotice": "Do not store fuel, approach restricted depots, queue in unsafe locations or rely on forwarded stock rumours. Do not publish sensitive depot inventory, security or delivery details. This hub does not show live fuel availability or determine who receives priority supply.",
  "reportHeading": "Fuel supply notice / service impact enquiry",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate locality / district",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "fuelType",
      "label": "Fuel service category",
      "type": "select",
      "required": true,
      "maxLength": 100,
      "options": [
        "Petrol / diesel retail supply",
        "LPG household supply",
        "Fuel for public transport",
        "Fuel for emergency / essential services",
        "Other / not sure"
      ]
    },
    {
      "name": "issueType",
      "label": "Public information concern",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Official interruption notice unclear",
        "Published outlet information appears outdated",
        "Essential-service priority guidance unclear",
        "Conflicting public supply notices",
        "Complaint route not clear",
        "Other / uncertain"
      ]
    },
    {
      "name": "observedDate",
      "label": "Notice / observation date",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "description",
      "label": "Non-sensitive public information question",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    },
    {
      "name": "noticeReference",
      "label": "Published notice reference (optional)",
      "type": "text",
      "required": false,
      "maxLength": 100
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official fuel supply notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Affected district / service area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Issuing department / authorised provider",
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
      "label": "Published notice state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "corrected",
        "withdrawn",
        "restored",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Use only official fuel supply notices and authorised outlet information.",
    "Do not approach restricted depots or publish sensitive inventory / security details.",
    "Do not store fuel unsafely or act on forwarded scarcity rumours.",
    "Follow official emergency-service instructions; this hub does not allocate priority fuel."
  ],
  "authorityRoutes": [
    {
      "role": "District administration",
      "when": "The supply interruption affects multiple localities or an emergency essential-service plan.",
      "confirm": "The district order, affected area and official public information / grievance route."
    },
    {
      "role": "Authorised fuel retailer / oil marketing company",
      "when": "The issue concerns a retail outlet notice, booking or service complaint.",
      "confirm": "The provider's current official consumer channel and published outlet information."
    },
    {
      "role": "State / UT petroleum or civil supplies department",
      "when": "A State-level supply or public distribution direction applies.",
      "confirm": "The current government notification, coverage and designated public grievance route."
    },
    {
      "role": "Ministry of Petroleum and Natural Gas",
      "when": "The issue concerns national policy or a Central Government notice.",
      "confirm": "The official ministry publication and its stated scope; do not infer local stock availability."
    }
  ],
  "checklistGroups": [
    {
      "id": "source",
      "title": "Verify supply notices",
      "items": [
        "Open the original government or authorised provider notice.",
        "Record the issuing authority, affected area and publication time.",
        "Check for corrections, withdrawals or later restoration notices.",
        "Do not infer local stock from a national policy announcement."
      ]
    },
    {
      "id": "outlet",
      "title": "Confirm authorised outlet information",
      "items": [
        "Use the provider's official directory or consumer portal.",
        "Do not rely on forwarded phone numbers or unverified outlet lists.",
        "Treat a stale listing as unknown until reconfirmed."
      ]
    },
    {
      "id": "priority",
      "title": "Understand essential-service guidance",
      "items": [
        "Use only published government priority instructions.",
        "Do not assume an individual qualifies for priority allocation.",
        "Do not publish depot inventory, security or delivery details."
      ]
    },
    {
      "id": "safety",
      "title": "Avoid unsafe responses",
      "items": [
        "Do not hoard or store fuel unsafely.",
        "Do not approach restricted depots or delivery vehicles.",
        "Use official grievance channels for public information gaps."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "A forwarded message claims a locality has run out of fuel",
      "guidance": "Do not repeat the claim as fact. Check the latest authorised provider or district notice and label availability unknown if no current source exists."
    },
    {
      "title": "An essential-service priority list is unclear",
      "guidance": "Ask the issuing department to clarify the published criteria. Do not infer eligibility or promise allocation."
    },
    {
      "title": "A retail outlet listing is stale",
      "guidance": "Confirm the outlet through the authorised provider's official directory before travelling; the hub does not confirm live stock."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "Ministry of Petroleum and Natural Gas",
      "url": "https://mopng.gov.in/",
      "note": "Official national policy and public notices; local availability must be confirmed with the authorised provider."
    },
    {
      "label": "National Government Services Portal",
      "url": "https://services.india.gov.in/",
      "note": "Discover State and district public service channels."
    }
  ],
  "exportName": "fuel-supply-notice-enquiry",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"fuel-priority",
    "tabLabel":"Fuel interruption and essential-service info",
    "title":"Emergency fuel supply interruption and essential-service priority information hub",
    "description":"Review authority-published fuel supply notices and public essential-service priority guidance without publishing stock levels or granting individual entitlement.",
    "boundary":"No live fuel stock, depot inventory or delivery feed is connected. Priority information is only what an authority publishes; this tool does not grant entitlement, reserve fuel or dispatch supply.",
    "formTitle":"Add an authority-published fuel service notice",
    "recordsHeading":"Local fuel supply notice register",
    "searchPlaceholder":"Search district, fuel type or public service area",
    "draftTitle":"Fuel supply interruption preparation note",
    "exportName":"fuel-supply-notice-register.csv",
    "draftName":"fuel-supply-interruption-note.txt",
    "titleField":"fuelType","areaField":"publicServiceArea","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":7,"initialStatus":"draft",
    "statuses":["draft","source-check","authority-review","interruption-reported","priority-guidance-published","service-restored","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["authority-review","unverified"],"authority-review":["interruption-reported","priority-guidance-published","withdrawn"],"interruption-reported":["priority-guidance-published","service-restored","withdrawn"],"priority-guidance-published":["service-restored","withdrawn"],"service-restored":["withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Public notices","stale":"Stale sources","unverified":"Unverified","withdrawn":"Withdrawn","priorityNotices":"Priority notices"},
    "duplicateKeys":["district","fuelType","publicServiceArea","affectedService","noticeDate"],
    "exportFields":["localReference","district","fuelType","publicServiceArea","affectedService","priorityGuidance","authority","noticeDate","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"fuelType","label":"Public fuel service type","type":"select","required":true,"options":["Petrol","Diesel","CNG","LPG","Other public fuel service"]},
      {"name":"publicServiceArea","label":"Public service area","type":"text","required":true,"maxLength":120},
      {"name":"affectedService","label":"Essential public service category","type":"select","required":true,"options":["Public bus operations","Emergency service support information","Public utility service","Other essential public service"]},
      {"name":"priorityGuidance","label":"Priority guidance stated by authority","type":"textarea","required":false,"maxLength":180},
      {"name":"authority","label":"Issuing authority","type":"text","required":false,"maxLength":120},
      {"name":"noticeDate","label":"Notice publication date","type":"date","required":true},
      {"name":"publicSummary","label":"Neutral public service summary","type":"textarea","required":true,"maxLength":240},
      {"name":"sourceUrl","label":"Official source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","authority-review","interruption-reported","priority-guidance-published","service-restored","withdrawn","unverified"]}
    ],
    "initialRecords":fuelSupplyFixtures,
    "disclaimer":"No stock, allocation, entitlement or delivery guarantee is provided. No fuel is reserved or dispatched."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
