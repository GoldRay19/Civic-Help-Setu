export const FEATURE = {
  "slug": "national-scholarship-portal-institute-verification-pending",
  "title": "National Scholarship Portal Institute Verification Pending Status Guide",
  "summary": "A student-facing guide to institute-level scholarship verification, nodal officer routing and safe follow-up before later verification stages.",
  "warning": "This workspace does not access NSP accounts or change application status. Status labels and verification sequence may vary by scheme and academic year. Confirm current instructions on the official NSP and scheme portals. Never enter passwords, OTPs, full identity numbers or bank credentials.",
  "groups": [
    "Scholarship and institute authority",
    "Status meaning and verification stage",
    "Document readiness and mismatch checks",
    "Institute/nodal officer follow-up",
    "Privacy and escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Scholarship and institute authority",
      "label": "Identify the competent authority, service owner and jurisdiction for National Scholarship Portal, scheme owner and institute nodal officer jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Scholarship and institute authority",
      "label": "Locate the current official portal, prescribed form or notice for National Scholarship Portal, scheme owner and institute nodal officer jurisdiction; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Scholarship and institute authority",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for National Scholarship Portal, scheme owner and institute nodal officer jurisdiction; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Scholarship and institute authority",
      "label": "Record the official source title, HTTPS URL and last-verified date for National Scholarship Portal, scheme owner and institute nodal officer jurisdiction; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Status meaning and verification stage",
      "label": "Identify the competent authority, service owner and jurisdiction for institute verification pending status, stage definitions and workflow sequence.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Status meaning and verification stage",
      "label": "Locate the current official portal, prescribed form or notice for institute verification pending status, stage definitions and workflow sequence; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Status meaning and verification stage",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for institute verification pending status, stage definitions and workflow sequence; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Status meaning and verification stage",
      "label": "Record the official source title, HTTPS URL and last-verified date for institute verification pending status, stage definitions and workflow sequence; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Document readiness and mismatch checks",
      "label": "Identify the competent authority, service owner and jurisdiction for scheme-specific document completeness, institution details and mismatch review.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Document readiness and mismatch checks",
      "label": "Locate the current official portal, prescribed form or notice for scheme-specific document completeness, institution details and mismatch review; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Document readiness and mismatch checks",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for scheme-specific document completeness, institution details and mismatch review; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Document readiness and mismatch checks",
      "label": "Record the official source title, HTTPS URL and last-verified date for scheme-specific document completeness, institution details and mismatch review; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Institute/nodal officer follow-up",
      "label": "Identify the competent authority, service owner and jurisdiction for official institute contact, nodal officer follow-up and acknowledgement preparation.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Institute/nodal officer follow-up",
      "label": "Locate the current official portal, prescribed form or notice for official institute contact, nodal officer follow-up and acknowledgement preparation; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Institute/nodal officer follow-up",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official institute contact, nodal officer follow-up and acknowledgement preparation; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Institute/nodal officer follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for official institute contact, nodal officer follow-up and acknowledgement preparation; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Privacy and escalation",
      "label": "Identify the competent authority, service owner and jurisdiction for portal helpdesk, district/state escalation and student financial-data privacy.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Privacy and escalation",
      "label": "Locate the current official portal, prescribed form or notice for portal helpdesk, district/state escalation and student financial-data privacy; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Privacy and escalation",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for portal helpdesk, district/state escalation and student financial-data privacy; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for portal helpdesk, district/state escalation and student financial-data privacy; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "National Scholarship Portal",
    "Ministry/scheme guidelines",
    "Institute nodal officer notice",
    "State scholarship department portal",
    "Official NSP helpdesk"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
