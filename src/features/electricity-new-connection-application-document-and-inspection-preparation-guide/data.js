export const FEATURE = {
  "slug": "electricity-new-connection-application-document-and-inspection-preparation-guide",
  "title": "Electricity New Connection Application Document and Inspection Preparation Guide",
  "summary": "Prepare a domestic electricity connection application with provider-specific documents, published charges, inspection readiness and delay follow-up.",
  "warning": "Electrical work must be handled by qualified persons and in accordance with the DISCOM's requirements. Do not touch live wiring or attempt meter installation. Verify current charges and technical standards with the authorised provider.",
  "groups": [
    "DISCOM and connection category",
    "Applicant and premises documents",
    "Application and published charges",
    "Site inspection readiness",
    "Application tracking and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "DISCOM and connection category",
      "label": "Confirm the competent provider and jurisdiction for distribution licensee, supply area, connection category and load requirement.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "DISCOM and connection category",
      "label": "Locate the current official application form, portal or notice for distribution licensee, supply area, connection category and load requirement; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "DISCOM and connection category",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for distribution licensee, supply area, connection category and load requirement; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "DISCOM and connection category",
      "label": "Record the source title, HTTPS URL and last verification date for distribution licensee, supply area, connection category and load requirement; flag unknown details.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Applicant and premises documents",
      "label": "Confirm the competent provider and jurisdiction for proof of ownership or lawful occupancy and applicant documents prescribed by DISCOM.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Applicant and premises documents",
      "label": "Locate the current official application form, portal or notice for proof of ownership or lawful occupancy and applicant documents prescribed by DISCOM; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Applicant and premises documents",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for proof of ownership or lawful occupancy and applicant documents prescribed by DISCOM; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Applicant and premises documents",
      "label": "Record the source title, HTTPS URL and last verification date for proof of ownership or lawful occupancy and applicant documents prescribed by DISCOM; flag unknown details.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Application and published charges",
      "label": "Confirm the competent provider and jurisdiction for current application portal, published estimate, security deposit and authorised payment channel.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Application and published charges",
      "label": "Locate the current official application form, portal or notice for current application portal, published estimate, security deposit and authorised payment channel; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Application and published charges",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for current application portal, published estimate, security deposit and authorised payment channel; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Application and published charges",
      "label": "Record the source title, HTTPS URL and last verification date for current application portal, published estimate, security deposit and authorised payment channel; flag unknown details.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Site inspection readiness",
      "label": "Confirm the competent provider and jurisdiction for safe access to premises, wiring readiness and inspection requirements set by provider.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Site inspection readiness",
      "label": "Locate the current official application form, portal or notice for safe access to premises, wiring readiness and inspection requirements set by provider; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Site inspection readiness",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for safe access to premises, wiring readiness and inspection requirements set by provider; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Site inspection readiness",
      "label": "Record the source title, HTTPS URL and last verification date for safe access to premises, wiring readiness and inspection requirements set by provider; flag unknown details.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Application tracking and escalation",
      "label": "Confirm the competent provider and jurisdiction for application acknowledgement, inspection status and official grievance route.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Application tracking and escalation",
      "label": "Locate the current official application form, portal or notice for application acknowledgement, inspection status and official grievance route; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Application tracking and escalation",
      "label": "Check the applicable documents, published charges, eligibility or technical requirements for application acknowledgement, inspection status and official grievance route; distinguish rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Application tracking and escalation",
      "label": "Record the source title, HTTPS URL and last verification date for application acknowledgement, inspection status and official grievance route; flag unknown details.",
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
