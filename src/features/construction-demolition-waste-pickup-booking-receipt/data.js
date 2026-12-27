export const FEATURE = {
  "slug": "construction-demolition-waste-pickup-booking-receipt",
  "title": "Construction and Demolition Waste Pickup Booking and Receipt Guide",
  "summary": "A resident-facing checklist for booking authorised construction and demolition waste collection and retaining official disposal receipts.",
  "warning": "Pickup availability, charges and accepted materials vary by municipality and authorised operator. This workspace does not book a pickup or verify a receipt. Confirm the current local service details before moving debris. Do not dump waste in public spaces or enter unsafe demolition areas.",
  "groups": [
    "Municipal and authorised operator",
    "Waste category and booking scope",
    "Pickup request and published charges",
    "Handover receipt and follow-up",
    "Safe handling and illegal dumping reports"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Municipal and authorised operator",
      "label": "Identify the competent authority, service owner and jurisdiction for municipal waste authority and authorised C&D waste collection operator.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Municipal and authorised operator",
      "label": "Locate the current official portal, prescribed form or notice for municipal waste authority and authorised C&D waste collection operator; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Municipal and authorised operator",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for municipal waste authority and authorised C&D waste collection operator; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Municipal and authorised operator",
      "label": "Record the official source title, HTTPS URL and last-verified date for municipal waste authority and authorised C&D waste collection operator; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Waste category and booking scope",
      "label": "Identify the competent authority, service owner and jurisdiction for accepted construction debris categories, quantity rules and exclusions.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Waste category and booking scope",
      "label": "Locate the current official portal, prescribed form or notice for accepted construction debris categories, quantity rules and exclusions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Waste category and booking scope",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for accepted construction debris categories, quantity rules and exclusions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Waste category and booking scope",
      "label": "Record the official source title, HTTPS URL and last-verified date for accepted construction debris categories, quantity rules and exclusions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Pickup request and published charges",
      "label": "Identify the competent authority, service owner and jurisdiction for pickup booking portal, location/service area and published fee schedule.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Pickup request and published charges",
      "label": "Locate the current official portal, prescribed form or notice for pickup booking portal, location/service area and published fee schedule; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Pickup request and published charges",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for pickup booking portal, location/service area and published fee schedule; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Pickup request and published charges",
      "label": "Record the official source title, HTTPS URL and last-verified date for pickup booking portal, location/service area and published fee schedule; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Handover receipt and follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for collection appointment, handover inventory, receipt and status reference.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Handover receipt and follow-up",
      "label": "Locate the current official portal, prescribed form or notice for collection appointment, handover inventory, receipt and status reference; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Handover receipt and follow-up",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for collection appointment, handover inventory, receipt and status reference; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Handover receipt and follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for collection appointment, handover inventory, receipt and status reference; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Safe handling and illegal dumping reports",
      "label": "Identify the competent authority, service owner and jurisdiction for missed pickup, illegal dumping report, safe storage and escalation route.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Safe handling and illegal dumping reports",
      "label": "Locate the current official portal, prescribed form or notice for missed pickup, illegal dumping report, safe storage and escalation route; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Safe handling and illegal dumping reports",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for missed pickup, illegal dumping report, safe storage and escalation route; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Safe handling and illegal dumping reports",
      "label": "Record the official source title, HTTPS URL and last-verified date for missed pickup, illegal dumping report, safe storage and escalation route; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal C&D waste portal",
    "Local by-law and fee schedule",
    "Authorised operator notice",
    "Public works department publication",
    "Official grievance channel"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
