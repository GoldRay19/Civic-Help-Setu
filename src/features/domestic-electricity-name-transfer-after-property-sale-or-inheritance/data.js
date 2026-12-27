export const FEATURE = {
  "slug": "domestic-electricity-name-transfer-after-property-sale-or-inheritance",
  "title": "Domestic Electricity Name Transfer After Property Sale or Inheritance",
  "summary": "Prepare an electricity consumer name-transfer request after sale, inheritance or occupancy change, with DISCOM-specific evidence and status follow-up.",
  "warning": "Name-transfer requirements vary by state, DISCOM and the legal basis for the change. This guide does not establish ownership or succession rights. Confirm required documents with the provider and seek qualified advice for disputed title.",
  "groups": [
    "DISCOM and service jurisdiction",
    "Transfer reason and record review",
    "Sale or inheritance documents",
    "Application and inspection preparation",
    "Acknowledgement and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "DISCOM and service jurisdiction",
      "label": "Confirm the competent provider and jurisdiction for distribution company, service area and competent consumer office.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "DISCOM and service jurisdiction",
      "label": "Locate the current official application form, portal or notice for distribution company, service area and competent consumer office; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "DISCOM and service jurisdiction",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for distribution company, service area and competent consumer office; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "DISCOM and service jurisdiction",
      "label": "Record the source title, HTTPS URL and last verification date for distribution company, service area and competent consumer office; flag unknown details.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Transfer reason and record review",
      "label": "Confirm the competent provider and jurisdiction for sale, inheritance, tenancy or other permitted transfer basis and current consumer record.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Transfer reason and record review",
      "label": "Locate the current official application form, portal or notice for sale, inheritance, tenancy or other permitted transfer basis and current consumer record; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Transfer reason and record review",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for sale, inheritance, tenancy or other permitted transfer basis and current consumer record; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Transfer reason and record review",
      "label": "Record the source title, HTTPS URL and last verification date for sale, inheritance, tenancy or other permitted transfer basis and current consumer record; flag unknown details.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Sale or inheritance documents",
      "label": "Confirm the competent provider and jurisdiction for registered transfer document, succession evidence or occupancy proof required by local rules.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Sale or inheritance documents",
      "label": "Locate the current official application form, portal or notice for registered transfer document, succession evidence or occupancy proof required by local rules; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Sale or inheritance documents",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for registered transfer document, succession evidence or occupancy proof required by local rules; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Sale or inheritance documents",
      "label": "Record the source title, HTTPS URL and last verification date for registered transfer document, succession evidence or occupancy proof required by local rules; flag unknown details.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Application and inspection preparation",
      "label": "Confirm the competent provider and jurisdiction for official form, no-dues conditions, meter inspection and published charges.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Application and inspection preparation",
      "label": "Locate the current official application form, portal or notice for official form, no-dues conditions, meter inspection and published charges; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Application and inspection preparation",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for official form, no-dues conditions, meter inspection and published charges; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Application and inspection preparation",
      "label": "Record the source title, HTTPS URL and last verification date for official form, no-dues conditions, meter inspection and published charges; flag unknown details.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and escalation",
      "label": "Confirm the competent provider and jurisdiction for application reference, record update confirmation and grievance escalation.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and escalation",
      "label": "Locate the current official application form, portal or notice for application reference, record update confirmation and grievance escalation; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and escalation",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for application reference, record update confirmation and grievance escalation; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and escalation",
      "label": "Record the source title, HTTPS URL and last verification date for application reference, record update confirmation and grievance escalation; flag unknown details.",
      "required": false
    }
  ],
  "sourceTypes": [
    "DISCOM consumer portal",
    "Electricity supply code or regulator publication",
    "Official application and inspection notice",
    "Published fee schedule",
    "Consumer grievance forum"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
