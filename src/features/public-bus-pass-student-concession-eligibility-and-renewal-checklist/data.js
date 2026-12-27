export const FEATURE = {
  "slug": "public-bus-pass-student-concession-eligibility-and-renewal-checklist",
  "title": "Public Bus Pass Student Concession Eligibility and Renewal Checklist",
  "summary": "Prepare a student bus pass application or renewal using route- and operator-specific eligibility, institution verification and accessible application options.",
  "warning": "Student concession rules, routes, operators and renewal windows differ by location. Confirm current conditions with the relevant transport operator or institution; do not assume a national concession rate.",
  "groups": [
    "Transport operator and route jurisdiction",
    "Student eligibility and institution proof",
    "Application and concession documents",
    "Renewal and lost-pass steps",
    "Status and accessible alternatives"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Transport operator and route jurisdiction",
      "label": "Confirm the issuing authority and jurisdiction for state transport corporation, city operator, route and service area.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Transport operator and route jurisdiction",
      "label": "Locate the current official portal, form or notice for state transport corporation, city operator, route and service area; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Transport operator and route jurisdiction",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for state transport corporation, city operator, route and service area; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Transport operator and route jurisdiction",
      "label": "Record the official source title, HTTPS URL and last verification date for state transport corporation, city operator, route and service area; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Student eligibility and institution proof",
      "label": "Confirm the issuing authority and jurisdiction for student age or course conditions and institution verification requirements published by operator.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Student eligibility and institution proof",
      "label": "Locate the current official portal, form or notice for student age or course conditions and institution verification requirements published by operator; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Student eligibility and institution proof",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for student age or course conditions and institution verification requirements published by operator; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Student eligibility and institution proof",
      "label": "Record the official source title, HTTPS URL and last verification date for student age or course conditions and institution verification requirements published by operator; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Application and concession documents",
      "label": "Confirm the issuing authority and jurisdiction for official application form, student ID and other prescribed supporting documents.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Application and concession documents",
      "label": "Locate the current official portal, form or notice for official application form, student ID and other prescribed supporting documents; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Application and concession documents",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for official application form, student ID and other prescribed supporting documents; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Application and concession documents",
      "label": "Record the official source title, HTTPS URL and last verification date for official application form, student ID and other prescribed supporting documents; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Renewal and lost-pass steps",
      "label": "Confirm the issuing authority and jurisdiction for renewal window, lost-pass replacement and published charges or concession rules.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Renewal and lost-pass steps",
      "label": "Locate the current official portal, form or notice for renewal window, lost-pass replacement and published charges or concession rules; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Renewal and lost-pass steps",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for renewal window, lost-pass replacement and published charges or concession rules; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Renewal and lost-pass steps",
      "label": "Record the official source title, HTTPS URL and last verification date for renewal window, lost-pass replacement and published charges or concession rules; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Status and accessible alternatives",
      "label": "Confirm the issuing authority and jurisdiction for application reference, status channel and offline or accessible application alternative.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Status and accessible alternatives",
      "label": "Locate the current official portal, form or notice for application reference, status channel and offline or accessible application alternative; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Status and accessible alternatives",
      "label": "Check the applicable eligibility, supporting evidence, payment or filing requirements for application reference, status channel and offline or accessible application alternative; distinguish official rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Status and accessible alternatives",
      "label": "Record the official source title, HTTPS URL and last verification date for application reference, status channel and offline or accessible application alternative; mark unknown details unverified.",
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
