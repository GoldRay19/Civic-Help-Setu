export const FEATURE = {
  "slug": "municipal-dog-registration-and-pet-licence-renewal-information-guide",
  "title": "Municipal Dog Registration and Pet Licence Renewal Information Guide",
  "summary": "Help residents prepare for locality-specific dog registration or pet licence renewal and verify applicable forms, vaccination records, fees and municipal contacts.",
  "warning": "Requirements vary by local body. Do not treat this guide as a national licence rule or enter unnecessary personal, veterinary or financial details. Verify current fees and vaccination requirements with the municipality or authorised veterinary authority.",
  "groups": [
    "Municipal registration jurisdiction",
    "Owner and pet record preparation",
    "Vaccination and supporting documents",
    "Fee, renewal and submission checks",
    "Record correction and follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Municipal registration jurisdiction",
      "label": "Confirm the responsible authority and local jurisdiction for municipal pet registration rules, ward jurisdiction and competent authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Municipal registration jurisdiction",
      "label": "Find the current official form, portal or notice for municipal pet registration rules, ward jurisdiction and competent authority and record its effective date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Municipal registration jurisdiction",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for municipal pet registration rules, ward jurisdiction and competent authority; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Municipal registration jurisdiction",
      "label": "Record an official HTTPS source, publication date and last verification date for municipal pet registration rules, ward jurisdiction and competent authority; flag unknown information.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Owner and pet record preparation",
      "label": "Confirm the responsible authority and local jurisdiction for owner contact requirements and minimum pet details requested by official forms.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Owner and pet record preparation",
      "label": "Find the current official form, portal or notice for owner contact requirements and minimum pet details requested by official forms and record its effective date.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Owner and pet record preparation",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for owner contact requirements and minimum pet details requested by official forms; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Owner and pet record preparation",
      "label": "Record an official HTTPS source, publication date and last verification date for owner contact requirements and minimum pet details requested by official forms; flag unknown information.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Vaccination and supporting documents",
      "label": "Confirm the responsible authority and local jurisdiction for vaccination record format and validity only as specified by local rules.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Vaccination and supporting documents",
      "label": "Find the current official form, portal or notice for vaccination record format and validity only as specified by local rules and record its effective date.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Vaccination and supporting documents",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for vaccination record format and validity only as specified by local rules; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Vaccination and supporting documents",
      "label": "Record an official HTTPS source, publication date and last verification date for vaccination record format and validity only as specified by local rules; flag unknown information.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Fee, renewal and submission checks",
      "label": "Confirm the responsible authority and local jurisdiction for published fee schedule, renewal window, payment receipt and official portal.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Fee, renewal and submission checks",
      "label": "Find the current official form, portal or notice for published fee schedule, renewal window, payment receipt and official portal and record its effective date.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Fee, renewal and submission checks",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for published fee schedule, renewal window, payment receipt and official portal; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Fee, renewal and submission checks",
      "label": "Record an official HTTPS source, publication date and last verification date for published fee schedule, renewal window, payment receipt and official portal; flag unknown information.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Record correction and follow-up",
      "label": "Confirm the responsible authority and local jurisdiction for licence reference, correction request and acknowledgement follow-up.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Record correction and follow-up",
      "label": "Find the current official form, portal or notice for licence reference, correction request and acknowledgement follow-up and record its effective date.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Record correction and follow-up",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for licence reference, correction request and acknowledgement follow-up; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Record correction and follow-up",
      "label": "Record an official HTTPS source, publication date and last verification date for licence reference, correction request and acknowledgement follow-up; flag unknown information.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal veterinary or animal welfare notice",
    "Local body portal",
    "Authorised veterinary institution publication",
    "Official grievance channel",
    "Written authority clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
