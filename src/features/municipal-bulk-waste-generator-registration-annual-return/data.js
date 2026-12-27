export const FEATURE = {
  "slug": "municipal-bulk-waste-generator-registration-annual-return",
  "title": "Municipal Bulk Waste Generator Registration and Annual Return Preparation Guide",
  "summary": "A jurisdiction-aware workspace for checking bulk-waste-generator applicability and preparing municipal registration and annual-return records.",
  "warning": "Applicability thresholds, registration duties and annual-return requirements depend on current rules and local jurisdiction. This workspace does not determine legal compliance or file returns. Confirm with the competent local body and pollution-control authority. Do not enter confidential business or employee data.",
  "groups": [
    "Local-body and regulatory jurisdiction",
    "Applicability and generator classification",
    "Registration documents and records",
    "Annual return and submission",
    "Compliance and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Local-body and regulatory jurisdiction",
      "label": "Identify the competent authority, service owner and jurisdiction for municipal body, state pollution control board and competent waste-management authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Local-body and regulatory jurisdiction",
      "label": "Locate the current official portal, prescribed form or notice for municipal body, state pollution control board and competent waste-management authority; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Local-body and regulatory jurisdiction",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for municipal body, state pollution control board and competent waste-management authority; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Local-body and regulatory jurisdiction",
      "label": "Record the official source title, HTTPS URL and last-verified date for municipal body, state pollution control board and competent waste-management authority; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Applicability and generator classification",
      "label": "Identify the competent authority, service owner and jurisdiction for bulk waste generator definition, applicability threshold and category under current rules.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Applicability and generator classification",
      "label": "Locate the current official portal, prescribed form or notice for bulk waste generator definition, applicability threshold and category under current rules; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Applicability and generator classification",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for bulk waste generator definition, applicability threshold and category under current rules; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Applicability and generator classification",
      "label": "Record the official source title, HTTPS URL and last-verified date for bulk waste generator definition, applicability threshold and category under current rules; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Registration documents and records",
      "label": "Identify the competent authority, service owner and jurisdiction for registration form, establishment records and required supporting documents.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Registration documents and records",
      "label": "Locate the current official portal, prescribed form or notice for registration form, establishment records and required supporting documents; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Registration documents and records",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for registration form, establishment records and required supporting documents; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Registration documents and records",
      "label": "Record the official source title, HTTPS URL and last-verified date for registration form, establishment records and required supporting documents; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Annual return and submission",
      "label": "Identify the competent authority, service owner and jurisdiction for annual return period, reporting fields, submission channel and acknowledgement.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Annual return and submission",
      "label": "Locate the current official portal, prescribed form or notice for annual return period, reporting fields, submission channel and acknowledgement; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Annual return and submission",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for annual return period, reporting fields, submission channel and acknowledgement; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Annual return and submission",
      "label": "Record the official source title, HTTPS URL and last-verified date for annual return period, reporting fields, submission channel and acknowledgement; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Compliance and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for fee references, amendments, grievance route and compliance record privacy.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Compliance and source review",
      "label": "Locate the current official portal, prescribed form or notice for fee references, amendments, grievance route and compliance record privacy; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Compliance and source review",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for fee references, amendments, grievance route and compliance record privacy; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Compliance and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for fee references, amendments, grievance route and compliance record privacy; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "MoEFCC/CPCB official publication",
    "State Pollution Control Board portal",
    "Municipal solid waste by-law",
    "Official registration/return form",
    "Written authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
