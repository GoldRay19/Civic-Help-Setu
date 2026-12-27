export const FEATURE = {
  "slug": "municipal-tree-pruning-permission-and-emergency-fallen-branch-reporting-guide",
  "title": "Municipal Tree Pruning Permission and Emergency Fallen Branch Reporting Guide",
  "summary": "Identify the local tree authority, prepare permission requests for planned pruning and report fallen branches or urgent hazards without handling dangerous material.",
  "warning": "Never climb, cut, move or burn branches, and do not approach downed trees near electrical lines. Keep people away from immediate hazards and contact the locally authorised emergency or utility service.",
  "groups": [
    "Tree ownership and permission jurisdiction",
    "Pruning request preparation",
    "Fallen branch and hazard reporting",
    "Official response and follow-up",
    "Safety and environmental safeguards"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Tree ownership and permission jurisdiction",
      "label": "Identify the responsible authority and exact jurisdiction for tree location, land ownership and responsible municipal or forest authority.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Tree ownership and permission jurisdiction",
      "label": "Locate the current official portal, prescribed form or published notice for tree location, land ownership and responsible municipal or forest authority; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Tree ownership and permission jurisdiction",
      "label": "Check locally applicable documents, eligibility, fees or time limits for tree location, land ownership and responsible municipal or forest authority; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Tree ownership and permission jurisdiction",
      "label": "Record the official source title, HTTPS URL and last-verified date for tree location, land ownership and responsible municipal or forest authority; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Pruning request preparation",
      "label": "Identify the responsible authority and exact jurisdiction for whether pruning permission, inspection or written consent is required locally.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Pruning request preparation",
      "label": "Locate the current official portal, prescribed form or published notice for whether pruning permission, inspection or written consent is required locally; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Pruning request preparation",
      "label": "Check locally applicable documents, eligibility, fees or time limits for whether pruning permission, inspection or written consent is required locally; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Pruning request preparation",
      "label": "Record the official source title, HTTPS URL and last-verified date for whether pruning permission, inspection or written consent is required locally; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Fallen branch and hazard reporting",
      "label": "Identify the responsible authority and exact jurisdiction for species or protected-tree rules only when confirmed by the competent authority.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Fallen branch and hazard reporting",
      "label": "Locate the current official portal, prescribed form or published notice for species or protected-tree rules only when confirmed by the competent authority; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Fallen branch and hazard reporting",
      "label": "Check locally applicable documents, eligibility, fees or time limits for species or protected-tree rules only when confirmed by the competent authority; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Fallen branch and hazard reporting",
      "label": "Record the official source title, HTTPS URL and last-verified date for species or protected-tree rules only when confirmed by the competent authority; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Official response and follow-up",
      "label": "Identify the responsible authority and exact jurisdiction for fallen branch location, immediate public hazard and authorised emergency contact.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Official response and follow-up",
      "label": "Locate the current official portal, prescribed form or published notice for fallen branch location, immediate public hazard and authorised emergency contact; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Official response and follow-up",
      "label": "Check locally applicable documents, eligibility, fees or time limits for fallen branch location, immediate public hazard and authorised emergency contact; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Official response and follow-up",
      "label": "Record the official source title, HTTPS URL and last-verified date for fallen branch location, immediate public hazard and authorised emergency contact; leave unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Safety and environmental safeguards",
      "label": "Identify the responsible authority and exact jurisdiction for request acknowledgement, site inspection and safe status follow-up.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Safety and environmental safeguards",
      "label": "Locate the current official portal, prescribed form or published notice for request acknowledgement, site inspection and safe status follow-up; record the source and effective date.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Safety and environmental safeguards",
      "label": "Check locally applicable documents, eligibility, fees or time limits for request acknowledgement, site inspection and safe status follow-up; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Safety and environmental safeguards",
      "label": "Record the official source title, HTTPS URL and last-verified date for request acknowledgement, site inspection and safe status follow-up; leave unknown details unverified.",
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
