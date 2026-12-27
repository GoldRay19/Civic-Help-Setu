export const FEATURE = {
  "slug": "government-exam-photo-signature-defect-correction",
  "title": "Government Examination Application Photo and Signature Defect Correction Guide",
  "summary": "A candidate-facing guide to correcting rejected photograph or signature uploads through the official examination-body process.",
  "warning": "Image specifications and correction windows are examination-specific and can change. This tool does not validate or upload files to an exam portal. Follow the current official notice and never share passwords, OTPs or full identity numbers.",
  "groups": [
    "Exam body and application cycle",
    "Image upload specifications",
    "Defect notice and correction window",
    "Resubmission and acknowledgement",
    "Privacy and helpdesk escalation"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Exam body and application cycle",
      "label": "Identify the competent authority, service owner and jurisdiction for exam conducting authority, recruitment/examination cycle and official application portal.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Exam body and application cycle",
      "label": "Locate the current official portal, prescribed form or notice for exam conducting authority, recruitment/examination cycle and official application portal; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Exam body and application cycle",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for exam conducting authority, recruitment/examination cycle and official application portal; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Exam body and application cycle",
      "label": "Record the official source title, HTTPS URL and last-verified date for exam conducting authority, recruitment/examination cycle and official application portal; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Image upload specifications",
      "label": "Identify the competent authority, service owner and jurisdiction for photograph/signature file format, dimensions, size and background rules in the current notice.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Image upload specifications",
      "label": "Locate the current official portal, prescribed form or notice for photograph/signature file format, dimensions, size and background rules in the current notice; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Image upload specifications",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for photograph/signature file format, dimensions, size and background rules in the current notice; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Image upload specifications",
      "label": "Record the official source title, HTTPS URL and last-verified date for photograph/signature file format, dimensions, size and background rules in the current notice; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Defect notice and correction window",
      "label": "Identify the competent authority, service owner and jurisdiction for defect or rejection message, correction window and permitted number of resubmissions.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Defect notice and correction window",
      "label": "Locate the current official portal, prescribed form or notice for defect or rejection message, correction window and permitted number of resubmissions; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Defect notice and correction window",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for defect or rejection message, correction window and permitted number of resubmissions; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Defect notice and correction window",
      "label": "Record the official source title, HTTPS URL and last-verified date for defect or rejection message, correction window and permitted number of resubmissions; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Resubmission and acknowledgement",
      "label": "Identify the competent authority, service owner and jurisdiction for safe file preparation, re-upload process, acknowledgement and application status.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Resubmission and acknowledgement",
      "label": "Locate the current official portal, prescribed form or notice for safe file preparation, re-upload process, acknowledgement and application status; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Resubmission and acknowledgement",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for safe file preparation, re-upload process, acknowledgement and application status; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Resubmission and acknowledgement",
      "label": "Record the official source title, HTTPS URL and last-verified date for safe file preparation, re-upload process, acknowledgement and application status; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Privacy and helpdesk escalation",
      "label": "Identify the competent authority, service owner and jurisdiction for official helpdesk route, deadline escalation and protection of candidate credentials.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Privacy and helpdesk escalation",
      "label": "Locate the current official portal, prescribed form or notice for official helpdesk route, deadline escalation and protection of candidate credentials; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Privacy and helpdesk escalation",
      "label": "Check the applicable eligibility, document, deadline or institution-specific requirements for official helpdesk route, deadline escalation and protection of candidate credentials; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Privacy and helpdesk escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for official helpdesk route, deadline escalation and protection of candidate credentials; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Official examination portal",
    "Exam information bulletin",
    "Correction-window notification",
    "Official helpdesk notice",
    "Written exam-body clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
