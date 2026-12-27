export const FEATURE = {
  "slug": "public-playground-inclusive-play-equipment-availability-directory",
  "title": "Public Playground Inclusive Play Equipment Availability Directory",
  "summary": "A locality-aware directory template for published inclusive play equipment, accessible paths and facility feedback.",
  "warning": "Do not assume that equipment is present, usable or safe based on an old listing. Confirm facility details with the managing authority. Do not photograph children or collect identifiable information.",
  "groups": [
    "Facility location and ownership",
    "Inclusive play features",
    "Accessible routes and amenities",
    "Directory verification and corrections",
    "Feedback and privacy"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Facility location and ownership",
      "label": "Identify the responsible authority and jurisdiction for playground address, ward, managing authority and public access details.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Facility location and ownership",
      "label": "Locate the current official directory, notice or service channel for playground address, ward, managing authority and public access details; record its publication date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Facility location and ownership",
      "label": "Check the locally applicable facility, document or reporting requirements for playground address, ward, managing authority and public access details; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Facility location and ownership",
      "label": "Record the official source title, HTTPS URL and last-verified date for playground address, ward, managing authority and public access details; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Inclusive play features",
      "label": "Identify the responsible authority and jurisdiction for published inclusive equipment such as sensory, transfer or adaptive play features.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Inclusive play features",
      "label": "Locate the current official directory, notice or service channel for published inclusive equipment such as sensory, transfer or adaptive play features; record its publication date.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Inclusive play features",
      "label": "Check the locally applicable facility, document or reporting requirements for published inclusive equipment such as sensory, transfer or adaptive play features; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Inclusive play features",
      "label": "Record the official source title, HTTPS URL and last-verified date for published inclusive equipment such as sensory, transfer or adaptive play features; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Accessible routes and amenities",
      "label": "Identify the responsible authority and jurisdiction for accessible entrances, paths, surfaces, seating and toilet information.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Accessible routes and amenities",
      "label": "Locate the current official directory, notice or service channel for accessible entrances, paths, surfaces, seating and toilet information; record its publication date.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Accessible routes and amenities",
      "label": "Check the locally applicable facility, document or reporting requirements for accessible entrances, paths, surfaces, seating and toilet information; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Accessible routes and amenities",
      "label": "Record the official source title, HTTPS URL and last-verified date for accessible entrances, paths, surfaces, seating and toilet information; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Directory verification and corrections",
      "label": "Identify the responsible authority and jurisdiction for source publication date, last verification and correction workflow.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Directory verification and corrections",
      "label": "Locate the current official directory, notice or service channel for source publication date, last verification and correction workflow; record its publication date.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Directory verification and corrections",
      "label": "Check the locally applicable facility, document or reporting requirements for source publication date, last verification and correction workflow; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Directory verification and corrections",
      "label": "Record the official source title, HTTPS URL and last-verified date for source publication date, last verification and correction workflow; mark unknown details unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Feedback and privacy",
      "label": "Identify the responsible authority and jurisdiction for municipal feedback channel and non-identifying facility observations.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Feedback and privacy",
      "label": "Locate the current official directory, notice or service channel for municipal feedback channel and non-identifying facility observations; record its publication date.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Feedback and privacy",
      "label": "Check the locally applicable facility, document or reporting requirements for municipal feedback channel and non-identifying facility observations; separate confirmed rules from general guidance.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Feedback and privacy",
      "label": "Record the official source title, HTTPS URL and last-verified date for municipal feedback channel and non-identifying facility observations; mark unknown details unverified.",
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
