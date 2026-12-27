export const FEATURE = {
  "slug": "public-water-connection-new-application-and-meter-installation-checklist",
  "title": "Public Water Connection New Application and Meter Installation Checklist",
  "summary": "Prepare a locality-aware application for a new public water connection, including property documents, published charges, site inspection and meter installation follow-up.",
  "warning": "Connection eligibility, charges, meter specifications and processing steps vary by utility and locality. Verify current rules with the authorised water provider. Do not share payment credentials or assume a connection is approved.",
  "groups": [
    "Water utility and connection jurisdiction",
    "Property and applicant documents",
    "Application and published charges",
    "Inspection and meter installation",
    "Acknowledgement and service follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Water utility and connection jurisdiction",
      "label": "Confirm the competent authority and jurisdiction for water utility, ward, service zone and responsible local authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Water utility and connection jurisdiction",
      "label": "Locate the current official form, portal or notice for water utility, ward, service zone and responsible local authority; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Water utility and connection jurisdiction",
      "label": "Check the applicable property, document, fee or technical requirements for water utility, ward, service zone and responsible local authority; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Water utility and connection jurisdiction",
      "label": "Record the source title, HTTPS URL and last verification date for water utility, ward, service zone and responsible local authority; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Property and applicant documents",
      "label": "Confirm the competent authority and jurisdiction for ownership or occupancy evidence and any locally prescribed consent.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Property and applicant documents",
      "label": "Locate the current official form, portal or notice for ownership or occupancy evidence and any locally prescribed consent; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Property and applicant documents",
      "label": "Check the applicable property, document, fee or technical requirements for ownership or occupancy evidence and any locally prescribed consent; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Property and applicant documents",
      "label": "Record the source title, HTTPS URL and last verification date for ownership or occupancy evidence and any locally prescribed consent; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Application and published charges",
      "label": "Confirm the competent authority and jurisdiction for current application form, published charges and authorised payment channel.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Application and published charges",
      "label": "Locate the current official form, portal or notice for current application form, published charges and authorised payment channel; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Application and published charges",
      "label": "Check the applicable property, document, fee or technical requirements for current application form, published charges and authorised payment channel; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Application and published charges",
      "label": "Record the source title, HTTPS URL and last verification date for current application form, published charges and authorised payment channel; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Inspection and meter installation",
      "label": "Confirm the competent authority and jurisdiction for site access, inspection appointment, meter specification and installation record.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Inspection and meter installation",
      "label": "Locate the current official form, portal or notice for site access, inspection appointment, meter specification and installation record; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Inspection and meter installation",
      "label": "Check the applicable property, document, fee or technical requirements for site access, inspection appointment, meter specification and installation record; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Inspection and meter installation",
      "label": "Record the source title, HTTPS URL and last verification date for site access, inspection appointment, meter specification and installation record; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and service follow-up",
      "label": "Confirm the competent authority and jurisdiction for application reference, receipt, installation status and official grievance escalation.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and service follow-up",
      "label": "Locate the current official form, portal or notice for application reference, receipt, installation status and official grievance escalation; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and service follow-up",
      "label": "Check the applicable property, document, fee or technical requirements for application reference, receipt, installation status and official grievance escalation; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and service follow-up",
      "label": "Record the source title, HTTPS URL and last verification date for application reference, receipt, installation status and official grievance escalation; mark unknown information unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal property tax or water utility portal",
    "Official assessment or connection notice",
    "Published fee schedule",
    "Government grievance and appeal channel",
    "Written authority clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
