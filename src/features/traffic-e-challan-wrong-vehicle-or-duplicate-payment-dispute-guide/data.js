export const FEATURE = {
  "slug": "traffic-e-challan-wrong-vehicle-or-duplicate-payment-dispute-guide",
  "title": "Traffic E-Challan Wrong Vehicle or Duplicate Payment Dispute Guide",
  "summary": "Prepare an evidence-led dispute for an e-challan linked to the wrong vehicle or a duplicate payment through official traffic police or court channels.",
  "warning": "Do not ignore court notices or assume a challan is cancelled after submitting a dispute. Use only official government or court portals. Redact bank details, full vehicle identifiers where unnecessary and personal information from evidence.",
  "groups": [
    "Challan authority and record identification",
    "Wrong vehicle evidence",
    "Duplicate payment reconciliation",
    "Official dispute submission",
    "Acknowledgement and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Challan authority and record identification",
      "label": "Confirm the issuing authority and jurisdiction for issuing traffic police, state e-challan portal and court or virtual-court jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Challan authority and record identification",
      "label": "Locate the current official portal, form or notice for issuing traffic police, state e-challan portal and court or virtual-court jurisdiction; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Challan authority and record identification",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for issuing traffic police, state e-challan portal and court or virtual-court jurisdiction; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Challan authority and record identification",
      "label": "Record the official source title, HTTPS URL and last verification date for issuing traffic police, state e-challan portal and court or virtual-court jurisdiction; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Wrong vehicle evidence",
      "label": "Confirm the issuing authority and jurisdiction for vehicle details shown on challan compared with the correct registration record.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Wrong vehicle evidence",
      "label": "Locate the current official portal, form or notice for vehicle details shown on challan compared with the correct registration record; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Wrong vehicle evidence",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for vehicle details shown on challan compared with the correct registration record; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Wrong vehicle evidence",
      "label": "Record the official source title, HTTPS URL and last verification date for vehicle details shown on challan compared with the correct registration record; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Duplicate payment reconciliation",
      "label": "Confirm the issuing authority and jurisdiction for payment receipts, transaction references and bank statement entries with sensitive data redacted.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Duplicate payment reconciliation",
      "label": "Locate the current official portal, form or notice for payment receipts, transaction references and bank statement entries with sensitive data redacted; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Duplicate payment reconciliation",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for payment receipts, transaction references and bank statement entries with sensitive data redacted; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Duplicate payment reconciliation",
      "label": "Record the official source title, HTTPS URL and last verification date for payment receipts, transaction references and bank statement entries with sensitive data redacted; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Official dispute submission",
      "label": "Confirm the issuing authority and jurisdiction for official dispute or grievance form and supporting evidence requirements.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Official dispute submission",
      "label": "Locate the current official portal, form or notice for official dispute or grievance form and supporting evidence requirements; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Official dispute submission",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for official dispute or grievance form and supporting evidence requirements; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Official dispute submission",
      "label": "Record the official source title, HTTPS URL and last verification date for official dispute or grievance form and supporting evidence requirements; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Acknowledgement and escalation",
      "label": "Confirm the issuing authority and jurisdiction for dispute acknowledgement, payment reconciliation and court or authority follow-up.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Acknowledgement and escalation",
      "label": "Locate the current official portal, form or notice for dispute acknowledgement, payment reconciliation and court or authority follow-up; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Acknowledgement and escalation",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for dispute acknowledgement, payment reconciliation and court or authority follow-up; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Acknowledgement and escalation",
      "label": "Record the official source title, HTTPS URL and last verification date for dispute acknowledgement, payment reconciliation and court or authority follow-up; mark unknown details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "State transport or traffic police portal",
    "Official challan or concession notice",
    "Court or virtual-court publication",
    "Published grievance channel",
    "Written authority clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
