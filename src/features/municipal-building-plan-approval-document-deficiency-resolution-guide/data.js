export const FEATURE = {
  "slug": "municipal-building-plan-approval-document-deficiency-resolution-guide",
  "title": "Municipal Building Plan Approval Document Deficiency Resolution Guide",
  "summary": "Help applicants interpret building-plan scrutiny objections, organise missing drawings and prepare a compliant resubmission with qualified professional support.",
  "warning": "This guide is not architectural, structural or legal certification. Do not alter technical drawings or claim compliance without a qualified professional. Follow the exact objection notice and current local building regulations.",
  "groups": [
    "Approving authority and application record",
    "Deficiency notice interpretation",
    "Drawing and document correction",
    "Professional certification and resubmission",
    "Status and appeal follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Approving authority and application record",
      "label": "Confirm the competent authority and exact jurisdiction for municipal development authority, plot jurisdiction and application reference.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Approving authority and application record",
      "label": "Locate the current official form, notice or portal for municipal development authority, plot jurisdiction and application reference; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Approving authority and application record",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for municipal development authority, plot jurisdiction and application reference; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Approving authority and application record",
      "label": "Record the source title, HTTPS URL and last verification date for municipal development authority, plot jurisdiction and application reference; flag unknown information.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Deficiency notice interpretation",
      "label": "Confirm the competent authority and exact jurisdiction for each objection wording, cited rule, notice date and response deadline.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Deficiency notice interpretation",
      "label": "Locate the current official form, notice or portal for each objection wording, cited rule, notice date and response deadline; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Deficiency notice interpretation",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for each objection wording, cited rule, notice date and response deadline; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Deficiency notice interpretation",
      "label": "Record the source title, HTTPS URL and last verification date for each objection wording, cited rule, notice date and response deadline; flag unknown information.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Drawing and document correction",
      "label": "Confirm the competent authority and exact jurisdiction for missing site plan, floor plan, ownership proof or technical annexure listed in notice.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Drawing and document correction",
      "label": "Locate the current official form, notice or portal for missing site plan, floor plan, ownership proof or technical annexure listed in notice; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Drawing and document correction",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for missing site plan, floor plan, ownership proof or technical annexure listed in notice; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Drawing and document correction",
      "label": "Record the source title, HTTPS URL and last verification date for missing site plan, floor plan, ownership proof or technical annexure listed in notice; flag unknown information.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Professional certification and resubmission",
      "label": "Confirm the competent authority and exact jurisdiction for licensed architect or qualified engineer review and required signatures.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Professional certification and resubmission",
      "label": "Locate the current official form, notice or portal for licensed architect or qualified engineer review and required signatures; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Professional certification and resubmission",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for licensed architect or qualified engineer review and required signatures; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Professional certification and resubmission",
      "label": "Record the source title, HTTPS URL and last verification date for licensed architect or qualified engineer review and required signatures; flag unknown information.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Status and appeal follow-up",
      "label": "Confirm the competent authority and exact jurisdiction for resubmission receipt, scrutiny status and official appeal or clarification route.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Status and appeal follow-up",
      "label": "Locate the current official form, notice or portal for resubmission receipt, scrutiny status and official appeal or clarification route; capture issue and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Status and appeal follow-up",
      "label": "Check the applicable record, evidence, qualification or deadline requirements for resubmission receipt, scrutiny status and official appeal or clarification route; distinguish formal rules from guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Status and appeal follow-up",
      "label": "Record the source title, HTTPS URL and last verification date for resubmission receipt, scrutiny status and official appeal or clarification route; flag unknown information.",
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
