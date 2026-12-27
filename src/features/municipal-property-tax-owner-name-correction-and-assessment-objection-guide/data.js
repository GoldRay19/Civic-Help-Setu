export const FEATURE = {
  "slug": "municipal-property-tax-owner-name-correction-and-assessment-objection-guide",
  "title": "Municipal Property Tax Owner Name Correction and Assessment Objection Guide",
  "summary": "Prepare an evidence-led request to correct municipal property assessment records or challenge an apparent assessment error through the competent local authority.",
  "warning": "Property tax assessment and mutation rules vary by municipality. This guide does not determine ownership or legal title. Verify the assessment record and objection deadline with the competent authority or a qualified professional.",
  "groups": [
    "Property and assessment jurisdiction",
    "Owner record and mutation linkage",
    "Assessment calculation review",
    "Correction or objection evidence",
    "Submission and appeal follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Property and assessment jurisdiction",
      "label": "Confirm the competent authority and jurisdiction for municipal assessment authority, property ward and assessment year.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Property and assessment jurisdiction",
      "label": "Locate the current official form, portal or notice for municipal assessment authority, property ward and assessment year; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Property and assessment jurisdiction",
      "label": "Check the applicable property, document, fee or technical requirements for municipal assessment authority, property ward and assessment year; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Property and assessment jurisdiction",
      "label": "Record the source title, HTTPS URL and last verification date for municipal assessment authority, property ward and assessment year; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Owner record and mutation linkage",
      "label": "Confirm the competent authority and jurisdiction for sale deed, inheritance or mutation linkage and current record mismatch without exposing full identifiers.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Owner record and mutation linkage",
      "label": "Locate the current official form, portal or notice for sale deed, inheritance or mutation linkage and current record mismatch without exposing full identifiers; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Owner record and mutation linkage",
      "label": "Check the applicable property, document, fee or technical requirements for sale deed, inheritance or mutation linkage and current record mismatch without exposing full identifiers; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Owner record and mutation linkage",
      "label": "Record the source title, HTTPS URL and last verification date for sale deed, inheritance or mutation linkage and current record mismatch without exposing full identifiers; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Assessment calculation review",
      "label": "Confirm the competent authority and jurisdiction for taxable area, property category, published rate and calculation entries shown on official bill.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Assessment calculation review",
      "label": "Locate the current official form, portal or notice for taxable area, property category, published rate and calculation entries shown on official bill; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Assessment calculation review",
      "label": "Check the applicable property, document, fee or technical requirements for taxable area, property category, published rate and calculation entries shown on official bill; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Assessment calculation review",
      "label": "Record the source title, HTTPS URL and last verification date for taxable area, property category, published rate and calculation entries shown on official bill; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Correction or objection evidence",
      "label": "Confirm the competent authority and jurisdiction for supporting documents, prior receipts, inspection request and grounds for correction.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Correction or objection evidence",
      "label": "Locate the current official form, portal or notice for supporting documents, prior receipts, inspection request and grounds for correction; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Correction or objection evidence",
      "label": "Check the applicable property, document, fee or technical requirements for supporting documents, prior receipts, inspection request and grounds for correction; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Correction or objection evidence",
      "label": "Record the source title, HTTPS URL and last verification date for supporting documents, prior receipts, inspection request and grounds for correction; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Submission and appeal follow-up",
      "label": "Confirm the competent authority and jurisdiction for official objection form, acknowledgement, response notice and appeal channel.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Submission and appeal follow-up",
      "label": "Locate the current official form, portal or notice for official objection form, acknowledgement, response notice and appeal channel; capture publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Submission and appeal follow-up",
      "label": "Check the applicable property, document, fee or technical requirements for official objection form, acknowledgement, response notice and appeal channel; separate official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Submission and appeal follow-up",
      "label": "Record the source title, HTTPS URL and last verification date for official objection form, acknowledgement, response notice and appeal channel; mark unknown information unverified.",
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
