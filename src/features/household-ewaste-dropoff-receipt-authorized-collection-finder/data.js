export const FEATURE = {
  "slug": "household-ewaste-dropoff-receipt-authorized-collection-finder",
  "title": "Household E-Waste Drop-Off Receipt and Authorized Collection Point Finder",
  "summary": "A locality-aware guide to authorised household e-waste collection channels, accepted categories and handover receipt preparation.",
  "warning": "This workspace is not a live locator and does not verify that a collection point is currently open or authorised. Confirm authorisation and accepted categories with the relevant pollution-control board or official collection programme. Do not dismantle devices or share personal data stored on them.",
  "groups": [
    "Local authority and authorised network",
    "Accepted household e-waste categories",
    "Drop-off location and operating details",
    "Handover receipt and complaint",
    "Environmental safety and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Local authority and authorised network",
      "label": "Identify the competent authority, service owner and jurisdiction for municipal authority, state pollution control board and authorised e-waste network.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Local authority and authorised network",
      "label": "Locate the current official portal, prescribed form or notice for municipal authority, state pollution control board and authorised e-waste network; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Local authority and authorised network",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for municipal authority, state pollution control board and authorised e-waste network; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Local authority and authorised network",
      "label": "Record the official source title, HTTPS URL and last-verified date for municipal authority, state pollution control board and authorised e-waste network; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Accepted household e-waste categories",
      "label": "Identify the competent authority, service owner and jurisdiction for accepted household electronic items, excluded items and safe handling categories.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Accepted household e-waste categories",
      "label": "Locate the current official portal, prescribed form or notice for accepted household electronic items, excluded items and safe handling categories; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Accepted household e-waste categories",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for accepted household electronic items, excluded items and safe handling categories; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Accepted household e-waste categories",
      "label": "Record the official source title, HTTPS URL and last-verified date for accepted household electronic items, excluded items and safe handling categories; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Drop-off location and operating details",
      "label": "Identify the competent authority, service owner and jurisdiction for authorised collection point address, operating hours and service-area coverage.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Drop-off location and operating details",
      "label": "Locate the current official portal, prescribed form or notice for authorised collection point address, operating hours and service-area coverage; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Drop-off location and operating details",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for authorised collection point address, operating hours and service-area coverage; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Drop-off location and operating details",
      "label": "Record the official source title, HTTPS URL and last-verified date for authorised collection point address, operating hours and service-area coverage; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Handover receipt and complaint",
      "label": "Identify the competent authority, service owner and jurisdiction for handover receipt, material description, collection acknowledgement and complaint route.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Handover receipt and complaint",
      "label": "Locate the current official portal, prescribed form or notice for handover receipt, material description, collection acknowledgement and complaint route; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Handover receipt and complaint",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for handover receipt, material description, collection acknowledgement and complaint route; distinguish mandatory rules from general guidance.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Handover receipt and complaint",
      "label": "Record the official source title, HTTPS URL and last-verified date for handover receipt, material description, collection acknowledgement and complaint route; mark unavailable details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Environmental safety and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for closed or inaccurate listing report, safe transport and personal-data protection.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Environmental safety and source review",
      "label": "Locate the current official portal, prescribed form or notice for closed or inaccurate listing report, safe transport and personal-data protection; record its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Environmental safety and source review",
      "label": "Check the applicable eligibility, document, deadline or locality-specific requirements for closed or inaccurate listing report, safe transport and personal-data protection; distinguish mandatory rules from general guidance.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Environmental safety and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for closed or inaccurate listing report, safe transport and personal-data protection; mark unavailable details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "CPCB official portal",
    "State Pollution Control Board publication",
    "Municipal collection notice",
    "Authorised producer/recycler directory",
    "Written authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
