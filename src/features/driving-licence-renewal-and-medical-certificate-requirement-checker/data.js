export const FEATURE = {
  "slug": "driving-licence-renewal-and-medical-certificate-requirement-checker",
  "title": "Driving Licence Renewal and Medical Certificate Requirement Checker",
  "summary": "Help drivers prepare a licence renewal by checking the applicable state transport process, licence class, age-related medical certificate rules and appointment requirements.",
  "warning": "Medical certificate requirements and renewal procedures depend on current law, age, licence class and state rules. Verify requirements on the official transport portal; this checklist is not a medical or legal determination.",
  "groups": [
    "State transport authority and licence class",
    "Expiry and renewal window",
    "Medical certificate applicability",
    "Documents, fee and appointment",
    "Submission status and returned application"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "State transport authority and licence class",
      "label": "Confirm the competent transport authority and jurisdiction for state transport authority, RTO and licence class/category.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "State transport authority and licence class",
      "label": "Locate the current official form, portal or rule for state transport authority, RTO and licence class/category; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "State transport authority and licence class",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for state transport authority, RTO and licence class/category; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "State transport authority and licence class",
      "label": "Record the official source title, HTTPS URL and last verification date for state transport authority, RTO and licence class/category; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Expiry and renewal window",
      "label": "Confirm the competent transport authority and jurisdiction for licence expiry date, renewal application window and official rules.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Expiry and renewal window",
      "label": "Locate the current official form, portal or rule for licence expiry date, renewal application window and official rules; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Expiry and renewal window",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for licence expiry date, renewal application window and official rules; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Expiry and renewal window",
      "label": "Record the official source title, HTTPS URL and last verification date for licence expiry date, renewal application window and official rules; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Medical certificate applicability",
      "label": "Confirm the competent transport authority and jurisdiction for age or vehicle-class related medical certificate requirements in current rules.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Medical certificate applicability",
      "label": "Locate the current official form, portal or rule for age or vehicle-class related medical certificate requirements in current rules; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Medical certificate applicability",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for age or vehicle-class related medical certificate requirements in current rules; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Medical certificate applicability",
      "label": "Record the official source title, HTTPS URL and last verification date for age or vehicle-class related medical certificate requirements in current rules; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Documents, fee and appointment",
      "label": "Confirm the competent transport authority and jurisdiction for official form, identity/address evidence, photograph and published fees.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Documents, fee and appointment",
      "label": "Locate the current official form, portal or rule for official form, identity/address evidence, photograph and published fees; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Documents, fee and appointment",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for official form, identity/address evidence, photograph and published fees; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Documents, fee and appointment",
      "label": "Record the official source title, HTTPS URL and last verification date for official form, identity/address evidence, photograph and published fees; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Submission status and returned application",
      "label": "Confirm the competent transport authority and jurisdiction for application reference, appointment status and correction steps for returned applications.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Submission status and returned application",
      "label": "Locate the current official form, portal or rule for application reference, appointment status and correction steps for returned applications; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Submission status and returned application",
      "label": "Check the applicable documents, fees, eligibility or medical requirements for application reference, appointment status and correction steps for returned applications; distinguish binding rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Submission status and returned application",
      "label": "Record the official source title, HTTPS URL and last verification date for application reference, appointment status and correction steps for returned applications; mark unknown details unverified.",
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
