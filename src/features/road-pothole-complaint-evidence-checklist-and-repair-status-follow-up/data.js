export const FEATURE = {
  "slug": "road-pothole-complaint-evidence-checklist-and-repair-status-follow-up",
  "title": "Road Pothole Complaint Evidence Checklist and Repair Status Follow-Up",
  "summary": "Prepare a safe, location-specific pothole report, preserve a privacy-conscious evidence record and follow the repair acknowledgement through the responsible road authority.",
  "warning": "Do not enter a carriageway, stand in traffic or attempt measurements in an unsafe location. Do not obstruct vehicles or attempt repairs. Keep people and vehicle registration numbers out of evidence.",
  "groups": [
    "Road ownership and location",
    "Pothole condition and safe evidence",
    "Complaint submission and acknowledgement",
    "Repair status and escalation",
    "Privacy and personal safety"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Road ownership and location",
      "label": "Identify the responsible authority and exact jurisdiction for road segment, nearest landmark, direction of travel and ward boundary.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Road ownership and location",
      "label": "Locate the current official portal, prescribed form or published notice for road segment, nearest landmark, direction of travel and ward boundary; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Road ownership and location",
      "label": "Check locally applicable documents, eligibility, fees or time limits for road segment, nearest landmark, direction of travel and ward boundary; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Road ownership and location",
      "label": "Record the official source title, HTTPS URL and last-verified date for road segment, nearest landmark, direction of travel and ward boundary; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Pothole condition and safe evidence",
      "label": "Identify the responsible authority and exact jurisdiction for pothole dimensions only when safely observable, surface condition and traffic context.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Pothole condition and safe evidence",
      "label": "Locate the current official portal, prescribed form or published notice for pothole dimensions only when safely observable, surface condition and traffic context; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Pothole condition and safe evidence",
      "label": "Check locally applicable documents, eligibility, fees or time limits for pothole dimensions only when safely observable, surface condition and traffic context; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Pothole condition and safe evidence",
      "label": "Record the official source title, HTTPS URL and last-verified date for pothole dimensions only when safely observable, surface condition and traffic context; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Complaint submission and acknowledgement",
      "label": "Identify the responsible authority and exact jurisdiction for photographs from a safe public place without faces or number plates.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Complaint submission and acknowledgement",
      "label": "Locate the current official portal, prescribed form or published notice for photographs from a safe public place without faces or number plates; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Complaint submission and acknowledgement",
      "label": "Check locally applicable documents, eligibility, fees or time limits for photographs from a safe public place without faces or number plates; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Complaint submission and acknowledgement",
      "label": "Record the official source title, HTTPS URL and last-verified date for photographs from a safe public place without faces or number plates; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Repair status and escalation",
      "label": "Identify the responsible authority and exact jurisdiction for road-owning agency, municipal or public works complaint channel.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Repair status and escalation",
      "label": "Locate the current official portal, prescribed form or published notice for road-owning agency, municipal or public works complaint channel; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Repair status and escalation",
      "label": "Check locally applicable documents, eligibility, fees or time limits for road-owning agency, municipal or public works complaint channel; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Repair status and escalation",
      "label": "Record the official source title, HTTPS URL and last-verified date for road-owning agency, municipal or public works complaint channel; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Privacy and personal safety",
      "label": "Identify the responsible authority and exact jurisdiction for acknowledgement number, status checks and unresolved-report escalation.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Privacy and personal safety",
      "label": "Locate the current official portal, prescribed form or published notice for acknowledgement number, status checks and unresolved-report escalation; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Privacy and personal safety",
      "label": "Check locally applicable documents, eligibility, fees or time limits for acknowledgement number, status checks and unresolved-report escalation; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Privacy and personal safety",
      "label": "Record the official source title, HTTPS URL and last-verified date for acknowledgement number, status checks and unresolved-report escalation; leave unknown details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Municipal or district authority publication",
    "State department or service-provider portal",
    "Official application form or service notice",
    "Published grievance and appeal channel",
    "Written authority clarification"
  ]
};

export const EMPTY_SOURCE = {
  authority: '',
  jurisdiction: '',
  title: '',
  url: '',
  publishedAt: '',
  verifiedAt: '',
  section: '',
  status: 'unverified',
};
