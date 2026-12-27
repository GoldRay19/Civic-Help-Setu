export const FEATURE = {
  "slug": "postal-life-insurance-premium-receipt-and-policy-address-update-guide",
  "title": "Postal Life Insurance Premium Receipt and Policy Address Update Guide",
  "summary": "Prepare Postal Life Insurance servicing requests for premium receipt retrieval and correspondence address updates using official postal insurance channels.",
  "warning": "Do not enter policy numbers, full identity details, bank credentials, passwords or OTPs in this workspace. Use only official India Post or Postal Life Insurance channels and verify policy-specific requirements directly.",
  "groups": [
    "Policy servicing authority and channel",
    "Premium payment record",
    "Receipt retrieval and reconciliation",
    "Correspondence address update",
    "Acknowledgement and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Policy servicing authority and channel",
      "label": "Confirm the responsible provider and jurisdiction for Postal Life Insurance servicing office, official portal and policy jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Policy servicing authority and channel",
      "label": "Locate the current official form, portal or service notice for Postal Life Insurance servicing office, official portal and policy jurisdiction; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Policy servicing authority and channel",
      "label": "Check the applicable record, documents, billing or servicing requirements for Postal Life Insurance servicing office, official portal and policy jurisdiction; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Policy servicing authority and channel",
      "label": "Record the official source title, HTTPS URL and last verification date for Postal Life Insurance servicing office, official portal and policy jurisdiction; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Premium payment record",
      "label": "Confirm the responsible provider and jurisdiction for premium period, payment date and transaction reference without sharing credentials.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Premium payment record",
      "label": "Locate the current official form, portal or service notice for premium period, payment date and transaction reference without sharing credentials; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Premium payment record",
      "label": "Check the applicable record, documents, billing or servicing requirements for premium period, payment date and transaction reference without sharing credentials; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Premium payment record",
      "label": "Record the official source title, HTTPS URL and last verification date for premium period, payment date and transaction reference without sharing credentials; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Receipt retrieval and reconciliation",
      "label": "Confirm the responsible provider and jurisdiction for official receipt download path and missing receipt reconciliation request.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Receipt retrieval and reconciliation",
      "label": "Locate the current official form, portal or service notice for official receipt download path and missing receipt reconciliation request; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Receipt retrieval and reconciliation",
      "label": "Check the applicable record, documents, billing or servicing requirements for official receipt download path and missing receipt reconciliation request; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Receipt retrieval and reconciliation",
      "label": "Record the official source title, HTTPS URL and last verification date for official receipt download path and missing receipt reconciliation request; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Correspondence address update",
      "label": "Confirm the responsible provider and jurisdiction for accepted address proof and prescribed policy servicing update form.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Correspondence address update",
      "label": "Locate the current official form, portal or service notice for accepted address proof and prescribed policy servicing update form; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Correspondence address update",
      "label": "Check the applicable record, documents, billing or servicing requirements for accepted address proof and prescribed policy servicing update form; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Correspondence address update",
      "label": "Record the official source title, HTTPS URL and last verification date for accepted address proof and prescribed policy servicing update form; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and escalation",
      "label": "Confirm the responsible provider and jurisdiction for request acknowledgement, policy office follow-up and published grievance channel.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and escalation",
      "label": "Locate the current official form, portal or service notice for request acknowledgement, policy office follow-up and published grievance channel; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and escalation",
      "label": "Check the applicable record, documents, billing or servicing requirements for request acknowledgement, policy office follow-up and published grievance channel; separate formal rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and escalation",
      "label": "Record the official source title, HTTPS URL and last verification date for request acknowledgement, policy office follow-up and published grievance channel; mark unknown details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official provider portal",
    "India Post or PLI publication",
    "Published consumer service rules",
    "Official grievance channel",
    "Written servicing office clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
