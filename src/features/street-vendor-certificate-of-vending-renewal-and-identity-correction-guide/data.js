export const FEATURE = {
  "slug": "street-vendor-certificate-of-vending-renewal-and-identity-correction-guide",
  "title": "Street Vendor Certificate of Vending Renewal and Identity Correction Guide",
  "summary": "Guide street vendors through local certificate-of-vending renewal or correction preparation, Town Vending Committee routing and official grievance follow-up.",
  "warning": "Street vending rules and renewal processes depend on the local authority and applicable law. Do not share full identity numbers or pay unofficial intermediaries. Confirm the current process with the Town Vending Committee or competent local body.",
  "groups": [
    "Town Vending Committee and jurisdiction",
    "Certificate record verification",
    "Renewal and survey documents",
    "Identity correction preparation",
    "Submission and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Town Vending Committee and jurisdiction",
      "label": "Confirm the competent authority and exact jurisdiction for Town Vending Committee, local body, vending zone and competent jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Town Vending Committee and jurisdiction",
      "label": "Locate the current official form, notice or portal for Town Vending Committee, local body, vending zone and competent jurisdiction; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Town Vending Committee and jurisdiction",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for Town Vending Committee, local body, vending zone and competent jurisdiction; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Town Vending Committee and jurisdiction",
      "label": "Record the source title, HTTPS URL and last verification date for Town Vending Committee, local body, vending zone and competent jurisdiction; flag unknown information.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Certificate record verification",
      "label": "Confirm the competent authority and exact jurisdiction for certificate number handling, category and current survey record without exposing full identifiers.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Certificate record verification",
      "label": "Locate the current official form, notice or portal for certificate number handling, category and current survey record without exposing full identifiers; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Certificate record verification",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for certificate number handling, category and current survey record without exposing full identifiers; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Certificate record verification",
      "label": "Record the source title, HTTPS URL and last verification date for certificate number handling, category and current survey record without exposing full identifiers; flag unknown information.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Renewal and survey documents",
      "label": "Confirm the competent authority and exact jurisdiction for renewal notice, survey record, vendor category and locally accepted supporting documents.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Renewal and survey documents",
      "label": "Locate the current official form, notice or portal for renewal notice, survey record, vendor category and locally accepted supporting documents; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Renewal and survey documents",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for renewal notice, survey record, vendor category and locally accepted supporting documents; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Renewal and survey documents",
      "label": "Record the source title, HTTPS URL and last verification date for renewal notice, survey record, vendor category and locally accepted supporting documents; flag unknown information.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Identity correction preparation",
      "label": "Confirm the competent authority and exact jurisdiction for name or detail mismatch evidence and official correction procedure.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Identity correction preparation",
      "label": "Locate the current official form, notice or portal for name or detail mismatch evidence and official correction procedure; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Identity correction preparation",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for name or detail mismatch evidence and official correction procedure; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Identity correction preparation",
      "label": "Record the source title, HTTPS URL and last verification date for name or detail mismatch evidence and official correction procedure; flag unknown information.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Submission and grievance follow-up",
      "label": "Confirm the competent authority and exact jurisdiction for application acknowledgement, committee contact and published grievance channel.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Submission and grievance follow-up",
      "label": "Locate the current official form, notice or portal for application acknowledgement, committee contact and published grievance channel; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Submission and grievance follow-up",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for application acknowledgement, committee contact and published grievance channel; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Submission and grievance follow-up",
      "label": "Record the source title, HTTPS URL and last verification date for application acknowledgement, committee contact and published grievance channel; flag unknown information.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal authority portal",
    "Town Vending Committee notice",
    "Building bye-law or development regulation",
    "Official application or objection notice",
    "Government grievance or appeal channel"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
