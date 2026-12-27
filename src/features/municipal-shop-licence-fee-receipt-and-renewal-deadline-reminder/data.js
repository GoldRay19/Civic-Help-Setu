export const FEATURE = {
  "slug": "municipal-shop-licence-fee-receipt-and-renewal-deadline-reminder",
  "title": "Municipal Shop Licence Fee Receipt and Renewal Deadline Reminder",
  "summary": "Help shop operators locate the correct local licence category, verify official fee schedules, retrieve payment receipts and prepare renewal reminders.",
  "warning": "Municipal licence categories, fees and renewal dates vary by local body. Verify the current schedule and payment channel on the official municipal portal; do not rely on third-party agents or share payment credentials.",
  "groups": [
    "Licence category and authority",
    "Fee schedule and payment verification",
    "Receipt retrieval and reconciliation",
    "Renewal document preparation",
    "Deadline and grievance follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Licence category and authority",
      "label": "Confirm the responsible authority and jurisdiction for shop activity category, municipal jurisdiction and licensing authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Licence category and authority",
      "label": "Locate the current official form, schedule or portal for shop activity category, municipal jurisdiction and licensing authority; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Licence category and authority",
      "label": "Check applicable documents, fees, deadlines or facility standards for shop activity category, municipal jurisdiction and licensing authority; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Licence category and authority",
      "label": "Record the source title, HTTPS URL and last verification date for shop activity category, municipal jurisdiction and licensing authority; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Fee schedule and payment verification",
      "label": "Confirm the responsible authority and jurisdiction for published fee schedule, applicable period and official payment channel.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Fee schedule and payment verification",
      "label": "Locate the current official form, schedule or portal for published fee schedule, applicable period and official payment channel; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Fee schedule and payment verification",
      "label": "Check applicable documents, fees, deadlines or facility standards for published fee schedule, applicable period and official payment channel; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Fee schedule and payment verification",
      "label": "Record the source title, HTTPS URL and last verification date for published fee schedule, applicable period and official payment channel; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Receipt retrieval and reconciliation",
      "label": "Confirm the responsible authority and jurisdiction for receipt reference, payment date and reconciliation request for missing receipts.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Receipt retrieval and reconciliation",
      "label": "Locate the current official form, schedule or portal for receipt reference, payment date and reconciliation request for missing receipts; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Receipt retrieval and reconciliation",
      "label": "Check applicable documents, fees, deadlines or facility standards for receipt reference, payment date and reconciliation request for missing receipts; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Receipt retrieval and reconciliation",
      "label": "Record the source title, HTTPS URL and last verification date for receipt reference, payment date and reconciliation request for missing receipts; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Renewal document preparation",
      "label": "Confirm the responsible authority and jurisdiction for renewal form, supporting documents and category-specific declarations.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Renewal document preparation",
      "label": "Locate the current official form, schedule or portal for renewal form, supporting documents and category-specific declarations; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Renewal document preparation",
      "label": "Check applicable documents, fees, deadlines or facility standards for renewal form, supporting documents and category-specific declarations; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Renewal document preparation",
      "label": "Record the source title, HTTPS URL and last verification date for renewal form, supporting documents and category-specific declarations; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Deadline and grievance follow-up",
      "label": "Confirm the responsible authority and jurisdiction for renewal window, acknowledgement, late-fee rules only when officially published.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Deadline and grievance follow-up",
      "label": "Locate the current official form, schedule or portal for renewal window, acknowledgement, late-fee rules only when officially published; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Deadline and grievance follow-up",
      "label": "Check applicable documents, fees, deadlines or facility standards for renewal window, acknowledgement, late-fee rules only when officially published; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Deadline and grievance follow-up",
      "label": "Record the source title, HTTPS URL and last verification date for renewal window, acknowledgement, late-fee rules only when officially published; mark missing information unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal licence or sanitation portal",
    "Official fee schedule or notice",
    "Facility operator publication",
    "Government grievance portal",
    "Written local authority clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
