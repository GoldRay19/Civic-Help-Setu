import * as domainRules from '../../features/nsoc26-8127-telecom/domainRules.js';
import { telecomFixtures } from '../../features/nsoc26-8127-telecom/domainFixtures.js';
export default {
  id: '8127-emergency-public-internet-telecom-outage-grievance-relief-access-navigator',
  title: '[NSOC26][level3][feature] Emergency public internet and telecom outage grievance and relief access navigator',
  summary: 'Help residents prepare telecom outage complaints, understand operator grievance escalation and identify officially published offline alternatives when connectivity blocks emergency notices or welfare access.',
  focus: 'Includes a dedicated outage / continuity enquiry, official source register, freshness labels, authority routing, privacy-first fields, readiness checklist and session-only exports.',
  jurisdictionNote: 'Telecom operators, education departments and welfare authorities have different complaint and service responsibilities. Confirm the correct operator or public authority from its official website; no live local outage status is supplied.',
  pageComponent: 'EmergencyCivicResponseWorkspace',
  workspaceConfig: {
  "issueId": 8127,
  "displayTitle": "Emergency public internet and telecom outage grievance and relief access navigator",
  "description": "Help residents prepare telecom outage complaints, understand operator grievance escalation and identify officially published offline alternatives when connectivity blocks emergency notices or welfare access.",
  "safetyNotice": "Do not enter phone passwords, OTPs, SIM PINs, account credentials, full subscriber numbers or identity documents. Do not rely on unverified public Wi-Fi claims or share sensitive data over an unknown network. This navigator does not show live outage status or guarantee connectivity.",
  "reportHeading": "Telecom / internet service disruption report",
  "reportFields": [
    {
      "name": "area",
      "label": "Approximate locality / service area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "operator",
      "label": "Telecom operator (optional)",
      "type": "text",
      "required": false,
      "maxLength": 100
    },
    {
      "name": "serviceType",
      "label": "Affected service",
      "type": "select",
      "required": true,
      "maxLength": 120,
      "options": [
        "Mobile voice service",
        "Mobile data",
        "Fixed broadband",
        "Public internet access",
        "Emergency notice / welfare portal access",
        "Multiple / unsure"
      ]
    },
    {
      "name": "observedDate",
      "label": "Date outage was observed",
      "type": "date",
      "required": true,
      "maxLength": 10
    },
    {
      "name": "duration",
      "label": "Approximate duration (if known)",
      "type": "select",
      "required": false,
      "maxLength": 80,
      "options": [
        "Under 1 hour",
        "1–6 hours",
        "6–24 hours",
        "More than 24 hours",
        "Intermittent / unknown"
      ]
    },
    {
      "name": "description",
      "label": "Non-sensitive description (no subscriber IDs or phone numbers)",
      "type": "textarea",
      "required": true,
      "maxLength": 240
    }
  ],
  "noticeFields": [
    {
      "name": "title",
      "label": "Official outage / maintenance notice title",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "area",
      "label": "Affected locality / coverage area",
      "type": "text",
      "required": true,
      "maxLength": 160
    },
    {
      "name": "authority",
      "label": "Publishing telecom operator / authority",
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
      "label": "Notice state",
      "type": "select",
      "required": true,
      "maxLength": 40,
      "options": [
        "active",
        "restored",
        "planned",
        "withdrawn",
        "unknown"
      ]
    }
  ],
  "safetySteps": [
    "Use a trusted alternate communication method where available; do not assume an unknown public Wi-Fi network is safe.",
    "For immediate danger, use any available emergency communication channel or seek help from an appropriate local public authority.",
    "Do not share OTPs, passwords, SIM PINs or account credentials with anyone claiming to restore service.",
    "Keep outage reports free of full subscriber numbers and identity documents."
  ],
  "authorityRoutes": [
    {
      "role": "Telecom service provider grievance channel",
      "when": "The concern is a local network outage, billing impact or service quality issue.",
      "confirm": "The operator's published complaint registration method and the applicable complaint reference process."
    },
    {
      "role": "Operator Appellate Authority",
      "when": "The operator's complaint has not been resolved through its first-level process.",
      "confirm": "The current appellate authority details published by that operator and the required complaint reference."
    },
    {
      "role": "Telecom Regulatory Authority of India",
      "when": "The resident needs official consumer-rights and telecom grievance process guidance.",
      "confirm": "TRAI's current consumer guidance; do not assume TRAI directly resolves every individual operator complaint."
    },
    {
      "role": "Department of Telecommunications / public grievance route",
      "when": "The issue concerns a matter within the Department's public grievance scope.",
      "confirm": "The department's current jurisdiction and official public grievance channel."
    }
  ],
  "checklistGroups": [
    {
      "id": "outage",
      "title": "Record the service impact",
      "items": [
        "Record the approximate service area and date / duration.",
        "Separate voice, mobile data, fixed broadband and public access issues.",
        "Do not include full subscriber numbers, passwords or OTPs."
      ]
    },
    {
      "id": "operator",
      "title": "Use the operator grievance process",
      "items": [
        "Check the operator's current official complaint channel.",
        "Retain the operator complaint reference privately.",
        "Use the published Appellate Authority route if the first-level process is not resolved."
      ]
    },
    {
      "id": "offline",
      "title": "Plan for offline access",
      "items": [
        "Keep essential emergency information available offline from trusted official sources.",
        "Use an alternative trusted communication channel where available.",
        "Do not rely on unverified public Wi-Fi or unofficial contact lists."
      ]
    },
    {
      "id": "source",
      "title": "Check outage notices",
      "items": [
        "Open the operator's official outage or maintenance notice.",
        "Record the notice publication time and last checked date.",
        "Treat a stale or missing notice as unknown, not proof that service is restored."
      ]
    }
  ],
  "scenarios": [
    {
      "title": "An outage notice says service is restored",
      "guidance": "The notice may apply to a different area or service type. Compare the affected locality, operator and publication time; do not infer individual connectivity."
    },
    {
      "title": "The operator complaint is unresolved",
      "guidance": "Follow the operator's published escalation process and retain the complaint reference. Confirm current appellate steps from the operator's official site."
    },
    {
      "title": "A public Wi-Fi hotspot is suggested as an emergency workaround",
      "guidance": "Do not enter sensitive credentials on an unknown network. Use a trusted public authority or known provider channel and avoid sharing OTPs or passwords."
    }
  ],
  "officialStartingPoints": [
    {
      "label": "Telecom Regulatory Authority of India",
      "url": "https://www.trai.gov.in/",
      "note": "Official telecom consumer guidance and regulatory information."
    },
    {
      "label": "Department of Telecommunications",
      "url": "https://dot.gov.in/",
      "note": "Official department information; confirm the scope of its public grievance process."
    }
  ],
  "exportName": "telecom-outage-grievance",
  "liveFeedConnected": false,
  "initialNotices": [],
  "domainWorkflow": {
    "domainKey":"telecom-outage",
    "tabLabel":"Telecom outage and relief access",
    "title":"Emergency internet and telecom outage grievance tracker",
    "description":"Prepare a broad-area outage report, review provider/authority notices and record official offline alternatives without collecting subscriber credentials.",
    "boundary":"No live network feed, subscriber lookup or restoration test is connected. Do not enter phone numbers, subscriber IDs, SIM/IMEI details, OTPs or passwords. Sample records are synthetic.",
    "formTitle":"Add a public outage notice",
    "recordsHeading":"Local telecom outage register",
    "searchPlaceholder":"Search district, locality, provider or service",
    "draftTitle":"Telecom outage grievance preparation note",
    "exportName":"telecom-outage-register.csv",
    "draftName":"telecom-outage-preparation.txt",
    "titleField":"affectedService","areaField":"locality","statusField":"status","sourceField":"sourceUrl","verifiedField":"verifiedAt",
    "maxAgeDays":7,"initialStatus":"draft",
    "statuses":["draft","source-check","authority-review","provider-confirmed","restored","withdrawn","unverified"],
    "transitions":{"draft":["source-check","unverified"],"source-check":["authority-review","unverified"],"authority-review":["provider-confirmed","restored","withdrawn"],"provider-confirmed":["restored","withdrawn"],"restored":["withdrawn"],"unverified":["source-check"],"withdrawn":[]},
    "metricLabels":{"total":"Outage records","stale":"Stale notices","unverified":"Unverified","withdrawn":"Withdrawn"},
    "duplicateKeys":["district","locality","provider","affectedService","outageStart"],
    "exportFields":["localReference","district","locality","provider","affectedService","outageType","outageStart","offlineAlternative","sourceUrl","verifiedAt","status"],
    "fields":[
      {"name":"district","label":"District / broad area","type":"text","required":true,"maxLength":100},
      {"name":"locality","label":"Locality / public service area","type":"text","required":true,"maxLength":120},
      {"name":"provider","label":"Provider name as published","type":"text","required":true,"maxLength":120},
      {"name":"affectedService","label":"Affected service","type":"select","required":true,"options":["Mobile voice","Mobile data","Fixed broadband","Public internet access"]},
      {"name":"outageType","label":"Outage information type","type":"select","required":true,"options":["Public service interruption notice","Community outage report","Withdrawn service notice"]},
      {"name":"outageStart","label":"Outage start / observation date","type":"date","required":true},
      {"name":"offlineAlternative","label":"Official offline alternative, if published","type":"textarea","required":false,"maxLength":200},
      {"name":"sourceUrl","label":"Official provider / authority source URL","type":"url","required":false,"maxLength":500},
      {"name":"verifiedAt","label":"Last checked date","type":"date","required":false},
      {"name":"status","label":"Local review status","type":"select","required":true,"options":["draft","source-check","authority-review","provider-confirmed","restored","withdrawn","unverified"]}
    ],
    "initialRecords":telecomFixtures,
    "disclaimer":"This page does not test network availability, submit provider tickets or restore connectivity. Use only official offline alternatives; no contact number is invented."
  },
  "domainRules": domainRules
},
  checklist: [], steps: [], scenarios: [], sourceHints: [],
};
