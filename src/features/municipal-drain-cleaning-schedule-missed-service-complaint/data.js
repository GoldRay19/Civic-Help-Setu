export const FEATURE = {
  "slug": "municipal-drain-cleaning-schedule-missed-service-complaint",
  "title": "Municipal Drain Cleaning Schedule and Missed-Service Complaint Guide",
  "summary": "A ward-aware workspace for checking published drain-cleaning schedules and preparing factual missed-service or recurring-blockage complaints.",
  "warning": "This workspace does not provide live ward schedules or submit municipal complaints. Confirm road/drain ownership and current rosters with the local body. Do not enter drains, lift covers or attempt hazardous cleaning; use emergency channels for immediate risks.",
  "groups": [
    "Ward and asset ownership",
    "Published cleaning schedule",
    "Missed service and blockage evidence",
    "Complaint and acknowledgement",
    "Safety and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Ward and asset ownership",
      "label": "Identify the competent authority, service owner and jurisdiction for municipal ward, drainage division and authority responsible for the drain/asset.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Ward and asset ownership",
      "label": "Locate the current official portal, prescribed form, schedule or notice for municipal ward, drainage division and authority responsible for the drain/asset; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Ward and asset ownership",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for municipal ward, drainage division and authority responsible for the drain/asset; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Ward and asset ownership",
      "label": "Record the official source title, HTTPS URL and last-verified date for municipal ward, drainage division and authority responsible for the drain/asset; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Published cleaning schedule",
      "label": "Identify the competent authority, service owner and jurisdiction for published ward-level cleaning roster, service frequency and schedule changes.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Published cleaning schedule",
      "label": "Locate the current official portal, prescribed form, schedule or notice for published ward-level cleaning roster, service frequency and schedule changes; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Published cleaning schedule",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for published ward-level cleaning roster, service frequency and schedule changes; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Published cleaning schedule",
      "label": "Record the official source title, HTTPS URL and last-verified date for published ward-level cleaning roster, service frequency and schedule changes; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Missed service and blockage evidence",
      "label": "Identify the competent authority, service owner and jurisdiction for missed cleaning, recurring blockage and safe non-invasive observation records.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Missed service and blockage evidence",
      "label": "Locate the current official portal, prescribed form, schedule or notice for missed cleaning, recurring blockage and safe non-invasive observation records; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Missed service and blockage evidence",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for missed cleaning, recurring blockage and safe non-invasive observation records; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Missed service and blockage evidence",
      "label": "Record the official source title, HTTPS URL and last-verified date for missed cleaning, recurring blockage and safe non-invasive observation records; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Complaint and acknowledgement",
      "label": "Identify the competent authority, service owner and jurisdiction for official complaint form, location reference, acknowledgement and follow-up.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Complaint and acknowledgement",
      "label": "Locate the current official portal, prescribed form, schedule or notice for official complaint form, location reference, acknowledgement and follow-up; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Complaint and acknowledgement",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for official complaint form, location reference, acknowledgement and follow-up; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Complaint and acknowledgement",
      "label": "Record the official source title, HTTPS URL and last-verified date for official complaint form, location reference, acknowledgement and follow-up; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Safety and escalation",
      "label": "Identify the competent authority, service owner and jurisdiction for emergency escalation for flooding/health hazards, privacy and source freshness.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Safety and escalation",
      "label": "Locate the current official portal, prescribed form, schedule or notice for emergency escalation for flooding/health hazards, privacy and source freshness; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Safety and escalation",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for emergency escalation for flooding/health hazards, privacy and source freshness; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Safety and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for emergency escalation for flooding/health hazards, privacy and source freshness; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal ward portal",
    "Drainage/public health department notice",
    "Published cleaning roster",
    "Official grievance portal",
    "Written ward office clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
