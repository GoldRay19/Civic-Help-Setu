export const FEATURE = {
  "slug": "vehicle-registration-certificate-duplicate-and-hypothecation-removal-guide",
  "title": "Vehicle Registration Certificate Duplicate and Hypothecation Removal Guide",
  "summary": "Prepare a duplicate vehicle registration certificate request or loan hypothecation termination update through the relevant state transport authority.",
  "warning": "Vehicle record rules and forms vary by state. Never share OTPs, passwords or full identity details. For hypothecation removal, obtain the lender's official closure evidence and verify the required process with the RTO.",
  "groups": [
    "State transport authority and vehicle record",
    "Duplicate RC reason and evidence",
    "Loan closure and hypothecation documents",
    "Application and fee verification",
    "Status and correction follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "State transport authority and vehicle record",
      "label": "Confirm the competent transport authority and jurisdiction for state transport department, RTO jurisdiction and official vehicle record service.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "State transport authority and vehicle record",
      "label": "Locate the current official form, portal or rule for state transport department, RTO jurisdiction and official vehicle record service; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "State transport authority and vehicle record",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for state transport department, RTO jurisdiction and official vehicle record service; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "State transport authority and vehicle record",
      "label": "Record the official source title, HTTPS URL and last verification date for state transport department, RTO jurisdiction and official vehicle record service; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Duplicate RC reason and evidence",
      "label": "Confirm the competent transport authority and jurisdiction for lost, damaged or unavailable RC reason and officially accepted evidence.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Duplicate RC reason and evidence",
      "label": "Locate the current official form, portal or rule for lost, damaged or unavailable RC reason and officially accepted evidence; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Duplicate RC reason and evidence",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for lost, damaged or unavailable RC reason and officially accepted evidence; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Duplicate RC reason and evidence",
      "label": "Record the official source title, HTTPS URL and last verification date for lost, damaged or unavailable RC reason and officially accepted evidence; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Loan closure and hypothecation documents",
      "label": "Confirm the competent transport authority and jurisdiction for lender no-dues or termination confirmation and prescribed hypothecation removal form.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Loan closure and hypothecation documents",
      "label": "Locate the current official form, portal or rule for lender no-dues or termination confirmation and prescribed hypothecation removal form; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Loan closure and hypothecation documents",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for lender no-dues or termination confirmation and prescribed hypothecation removal form; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Loan closure and hypothecation documents",
      "label": "Record the official source title, HTTPS URL and last verification date for lender no-dues or termination confirmation and prescribed hypothecation removal form; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Application and fee verification",
      "label": "Confirm the competent transport authority and jurisdiction for current application portal, published fee schedule and authorised payment channel.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Application and fee verification",
      "label": "Locate the current official form, portal or rule for current application portal, published fee schedule and authorised payment channel; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Application and fee verification",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for current application portal, published fee schedule and authorised payment channel; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Application and fee verification",
      "label": "Record the official source title, HTTPS URL and last verification date for current application portal, published fee schedule and authorised payment channel; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Status and correction follow-up",
      "label": "Confirm the competent transport authority and jurisdiction for application acknowledgement, record update and official correction or grievance route.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Status and correction follow-up",
      "label": "Locate the current official form, portal or rule for application acknowledgement, record update and official correction or grievance route; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Status and correction follow-up",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for application acknowledgement, record update and official correction or grievance route; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Status and correction follow-up",
      "label": "Record the official source title, HTTPS URL and last verification date for application acknowledgement, record update and official correction or grievance route; mark unknown details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "State transport department portal",
    "Parivahan service information",
    "Official transport rules or circular",
    "Published fee schedule",
    "RTO grievance channel"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
