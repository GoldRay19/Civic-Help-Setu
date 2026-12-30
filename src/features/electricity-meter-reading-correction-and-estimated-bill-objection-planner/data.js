export const FEATURE = {
  "slug": "electricity-meter-reading-correction-and-estimated-bill-objection-planner",
  "title": "Electricity Meter Reading Correction and Estimated Bill Objection Planner",
  "summary": "Compare electricity meter readings with estimated bills, prepare a correction request and track acknowledgement or escalation through the distribution company.",
  "warning": "Do not open, tamper with or interfere with an electricity meter or wiring. Record only readings visible from a safe accessible position. Never include OTPs, payment credentials or full consumer identifiers.",
  "groups": [
    "DISCOM and billing period",
    "Meter reading evidence",
    "Estimated bill comparison",
    "Correction objection submission",
    "Acknowledgement and escalation",
    "Consumer name transfer and account correction"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "DISCOM and billing period",
      "label": "Confirm the responsible provider and jurisdiction for distribution company, consumer service area, meter identifier handling and bill cycle.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "DISCOM and billing period",
      "label": "Locate the current official form, portal or service notice for distribution company, consumer service area, meter identifier handling and bill cycle; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "DISCOM and billing period",
      "label": "Check the applicable record, documents, billing or servicing requirements for distribution company, consumer service area, meter identifier handling and bill cycle; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "DISCOM and billing period",
      "label": "Record the official source title, HTTPS URL and last verification date for distribution company, consumer service area, meter identifier handling and bill cycle; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Meter reading evidence",
      "label": "Confirm the responsible provider and jurisdiction for current and prior meter readings, reading dates and safe meter photograph.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Meter reading evidence",
      "label": "Locate the current official form, portal or service notice for current and prior meter readings, reading dates and safe meter photograph; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Meter reading evidence",
      "label": "Check the applicable record, documents, billing or servicing requirements for current and prior meter readings, reading dates and safe meter photograph; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Meter reading evidence",
      "label": "Record the official source title, HTTPS URL and last verification date for current and prior meter readings, reading dates and safe meter photograph; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Estimated bill comparison",
      "label": "Confirm the responsible provider and jurisdiction for estimated consumption, prior bills and calculation details printed on the bill.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Estimated bill comparison",
      "label": "Locate the current official form, portal or service notice for estimated consumption, prior bills and calculation details printed on the bill; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Estimated bill comparison",
      "label": "Check the applicable record, documents, billing or servicing requirements for estimated consumption, prior bills and calculation details printed on the bill; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Estimated bill comparison",
      "label": "Record the official source title, HTTPS URL and last verification date for estimated consumption, prior bills and calculation details printed on the bill; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Correction objection submission",
      "label": "Confirm the responsible provider and jurisdiction for official correction form, supporting evidence and published complaint route.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Correction objection submission",
      "label": "Locate the current official form, portal or service notice for official correction form, supporting evidence and published complaint route; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Correction objection submission",
      "label": "Check the applicable record, documents, billing or servicing requirements for official correction form, supporting evidence and published complaint route; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Correction objection submission",
      "label": "Record the official source title, HTTPS URL and last verification date for official correction form, supporting evidence and published complaint route; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and escalation",
      "label": "Confirm the responsible provider and jurisdiction for complaint reference, inspection request and consumer grievance escalation.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and escalation",
      "label": "Locate the current official form, portal or service notice for complaint reference, inspection request and consumer grievance escalation; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and escalation",
      "label": "Check the applicable record, documents, billing or servicing requirements for complaint reference, inspection request and consumer grievance escalation; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and escalation",
      "label": "Record the official source title, HTTPS URL and last verification date for complaint reference, inspection request and consumer grievance escalation; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-21",
      "group": "Consumer name transfer and account correction",
      "label": "Identify whether the request is a new owner or occupier name transfer, spelling correction, relationship update or another consumer-record change.",
      "required": true
    },
    {
      "id": "check-22",
      "group": "Consumer name transfer and account correction",
      "label": "Confirm the distribution company’s current name-transfer form, eligible applicant categories and proof-of-occupancy or ownership requirements.",
      "required": true
    },
    {
      "id": "check-23",
      "group": "Consumer name transfer and account correction",
      "label": "Ask the DISCOM to publish or confirm any applicable transfer fee, security-deposit adjustment, inspection requirement and effective date before payment.",
      "required": true
    },
    {
      "id": "check-24",
      "group": "Consumer name transfer and account correction",
      "label": "Retain the official acknowledgement and verify the corrected consumer name on the next bill; do not share a full consumer number in public notes.",
      "required": true
    }
  ],
  "sourceTypes": [
    "Official DISCOM portal",
    "State electricity supply code and consumer service rules",
    "Published transfer or servicing schedule",
    "Official consumer grievance channel",
    "Written subdivision office clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
