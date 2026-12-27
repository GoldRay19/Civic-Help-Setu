export const FEATURE = {
  "slug": "public-toilet-accessibility-feature-and-maintenance-complaint-submission-guide",
  "title": "Public Toilet Accessibility Feature and Maintenance Complaint Submission Guide",
  "summary": "Prepare a clear report about unavailable accessible toilet features, water failures or sanitation defects and route it to the responsible facility operator.",
  "warning": "Do not enter unsafe or restricted areas to collect evidence. Avoid photographing users or recording sensitive personal details. For immediate health or safety hazards, alert facility staff or the competent local authority.",
  "groups": [
    "Facility identification and jurisdiction",
    "Accessibility feature observation",
    "Water and sanitation condition",
    "Complaint submission and follow-up",
    "Privacy and safe evidence"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Facility identification and jurisdiction",
      "label": "Confirm the responsible authority and jurisdiction for toilet facility name, location, ward and managing authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Facility identification and jurisdiction",
      "label": "Locate the current official form, schedule or portal for toilet facility name, location, ward and managing authority; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Facility identification and jurisdiction",
      "label": "Check applicable documents, fees, deadlines or facility standards for toilet facility name, location, ward and managing authority; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Facility identification and jurisdiction",
      "label": "Record the source title, HTTPS URL and last verification date for toilet facility name, location, ward and managing authority; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Accessibility feature observation",
      "label": "Confirm the responsible authority and jurisdiction for accessible entrance, door, grab rails, transfer space, signage and usability observed safely.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Accessibility feature observation",
      "label": "Locate the current official form, schedule or portal for accessible entrance, door, grab rails, transfer space, signage and usability observed safely; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Accessibility feature observation",
      "label": "Check applicable documents, fees, deadlines or facility standards for accessible entrance, door, grab rails, transfer space, signage and usability observed safely; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Accessibility feature observation",
      "label": "Record the source title, HTTPS URL and last verification date for accessible entrance, door, grab rails, transfer space, signage and usability observed safely; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Water and sanitation condition",
      "label": "Confirm the responsible authority and jurisdiction for water supply, cleanliness, lighting, flush and maintenance issue categories.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Water and sanitation condition",
      "label": "Locate the current official form, schedule or portal for water supply, cleanliness, lighting, flush and maintenance issue categories; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Water and sanitation condition",
      "label": "Check applicable documents, fees, deadlines or facility standards for water supply, cleanliness, lighting, flush and maintenance issue categories; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Water and sanitation condition",
      "label": "Record the source title, HTTPS URL and last verification date for water supply, cleanliness, lighting, flush and maintenance issue categories; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Complaint submission and follow-up",
      "label": "Confirm the responsible authority and jurisdiction for official municipal or facility complaint channel, acknowledgement and escalation.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Complaint submission and follow-up",
      "label": "Locate the current official form, schedule or portal for official municipal or facility complaint channel, acknowledgement and escalation; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Complaint submission and follow-up",
      "label": "Check applicable documents, fees, deadlines or facility standards for official municipal or facility complaint channel, acknowledgement and escalation; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Complaint submission and follow-up",
      "label": "Record the source title, HTTPS URL and last verification date for official municipal or facility complaint channel, acknowledgement and escalation; mark missing information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Privacy and safe evidence",
      "label": "Confirm the responsible authority and jurisdiction for safe public observation, non-identifying photographs and sensitive location details.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Privacy and safe evidence",
      "label": "Locate the current official form, schedule or portal for safe public observation, non-identifying photographs and sensitive location details; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Privacy and safe evidence",
      "label": "Check applicable documents, fees, deadlines or facility standards for safe public observation, non-identifying photographs and sensitive location details; distinguish published rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Privacy and safe evidence",
      "label": "Record the source title, HTTPS URL and last verification date for safe public observation, non-identifying photographs and sensitive location details; mark missing information unverified.",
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
