export const FEATURE = {
  "slug": "public-park-maintenance-schedule-and-broken-equipment-complaint-guide",
  "title": "Public Park Maintenance Schedule and Broken Equipment Complaint Guide",
  "summary": "A practical guide to checking published park maintenance information and reporting damaged play or fitness equipment to the responsible local authority.",
  "warning": "Keep away from damaged equipment, electrical hazards and restricted maintenance areas. Do not attempt repairs or allow children to use equipment that appears unsafe; alert park staff or the responsible authority.",
  "groups": [
    "Park ownership and service jurisdiction",
    "Published maintenance information",
    "Broken equipment and hazard evidence",
    "Complaint acknowledgement and escalation",
    "Visitor safety and privacy"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Park ownership and service jurisdiction",
      "label": "Identify the responsible authority and jurisdiction for park name, ward, managing authority and service responsibility.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Park ownership and service jurisdiction",
      "label": "Locate the current official directory, notice or service channel for park name, ward, managing authority and service responsibility; record its publication date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Park ownership and service jurisdiction",
      "label": "Check the locally applicable facility, document or reporting requirements for park name, ward, managing authority and service responsibility; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Park ownership and service jurisdiction",
      "label": "Record the official source title, HTTPS URL and last-verified date for park name, ward, managing authority and service responsibility; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Published maintenance information",
      "label": "Identify the responsible authority and jurisdiction for official opening notices, maintenance schedules and seasonal advisories.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Published maintenance information",
      "label": "Locate the current official directory, notice or service channel for official opening notices, maintenance schedules and seasonal advisories; record its publication date.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Published maintenance information",
      "label": "Check the locally applicable facility, document or reporting requirements for official opening notices, maintenance schedules and seasonal advisories; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Published maintenance information",
      "label": "Record the official source title, HTTPS URL and last-verified date for official opening notices, maintenance schedules and seasonal advisories; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Broken equipment and hazard evidence",
      "label": "Identify the responsible authority and jurisdiction for equipment type, visible damage and location from a safe public area.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Broken equipment and hazard evidence",
      "label": "Locate the current official directory, notice or service channel for equipment type, visible damage and location from a safe public area; record its publication date.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Broken equipment and hazard evidence",
      "label": "Check the locally applicable facility, document or reporting requirements for equipment type, visible damage and location from a safe public area; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Broken equipment and hazard evidence",
      "label": "Record the official source title, HTTPS URL and last-verified date for equipment type, visible damage and location from a safe public area; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Complaint acknowledgement and escalation",
      "label": "Identify the responsible authority and jurisdiction for official complaint portal, acknowledgement reference and follow-up.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Complaint acknowledgement and escalation",
      "label": "Locate the current official directory, notice or service channel for official complaint portal, acknowledgement reference and follow-up; record its publication date.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Complaint acknowledgement and escalation",
      "label": "Check the locally applicable facility, document or reporting requirements for official complaint portal, acknowledgement reference and follow-up; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Complaint acknowledgement and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for official complaint portal, acknowledgement reference and follow-up; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Visitor safety and privacy",
      "label": "Identify the responsible authority and jurisdiction for urgent hazards, restricted areas and privacy-conscious evidence.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Visitor safety and privacy",
      "label": "Locate the current official directory, notice or service channel for urgent hazards, restricted areas and privacy-conscious evidence; record its publication date.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Visitor safety and privacy",
      "label": "Check the locally applicable facility, document or reporting requirements for urgent hazards, restricted areas and privacy-conscious evidence; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Visitor safety and privacy",
      "label": "Record the official source title, HTTPS URL and last-verified date for urgent hazards, restricted areas and privacy-conscious evidence; mark unknown details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal facility directory",
    "Local authority notice or schedule",
    "Official grievance portal",
    "Accessibility or public works publication",
    "Written authority clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
