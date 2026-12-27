export const FEATURE = {
  "slug": "stray-animal-injured-or-sick-animal-municipal-response-request-guide",
  "title": "Stray Animal Injured or Sick Animal Municipal Response Request Guide",
  "summary": "Prepare a safe, privacy-conscious request for municipal or authorised veterinary response to an injured or sick community animal.",
  "warning": "Do not touch, restrain, feed medication to, transport or attempt treatment of an injured or distressed animal unless directed by a qualified authorised responder. Keep a safe distance and use local emergency services for immediate danger.",
  "groups": [
    "Animal condition and safe observation",
    "Location and responsible authority",
    "Authorised response request",
    "Acknowledgement and follow-up",
    "Public and animal safety"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Animal condition and safe observation",
      "label": "Confirm the responsible authority and local jurisdiction for visible condition, urgency indicators and observation from a safe distance.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Animal condition and safe observation",
      "label": "Find the current official form, portal or notice for visible condition, urgency indicators and observation from a safe distance and record its effective date.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Animal condition and safe observation",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for visible condition, urgency indicators and observation from a safe distance; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Animal condition and safe observation",
      "label": "Record an official HTTPS source, publication date and last verification date for visible condition, urgency indicators and observation from a safe distance; flag unknown information.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Location and responsible authority",
      "label": "Confirm the responsible authority and local jurisdiction for street landmark, ward, property boundary and municipal veterinary jurisdiction.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Location and responsible authority",
      "label": "Find the current official form, portal or notice for street landmark, ward, property boundary and municipal veterinary jurisdiction and record its effective date.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Location and responsible authority",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for street landmark, ward, property boundary and municipal veterinary jurisdiction; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Location and responsible authority",
      "label": "Record an official HTTPS source, publication date and last verification date for street landmark, ward, property boundary and municipal veterinary jurisdiction; flag unknown information.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Authorised response request",
      "label": "Confirm the responsible authority and local jurisdiction for official animal welfare, municipal veterinary or authorised responder channel.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Authorised response request",
      "label": "Find the current official form, portal or notice for official animal welfare, municipal veterinary or authorised responder channel and record its effective date.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Authorised response request",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for official animal welfare, municipal veterinary or authorised responder channel; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Authorised response request",
      "label": "Record an official HTTPS source, publication date and last verification date for official animal welfare, municipal veterinary or authorised responder channel; flag unknown information.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Acknowledgement and follow-up",
      "label": "Confirm the responsible authority and local jurisdiction for request reference, response acknowledgement and safe follow-up.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Acknowledgement and follow-up",
      "label": "Find the current official form, portal or notice for request reference, response acknowledgement and safe follow-up and record its effective date.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Acknowledgement and follow-up",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for request reference, response acknowledgement and safe follow-up; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Acknowledgement and follow-up",
      "label": "Record an official HTTPS source, publication date and last verification date for request reference, response acknowledgement and safe follow-up; flag unknown information.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Public and animal safety",
      "label": "Confirm the responsible authority and local jurisdiction for risks from traffic, aggressive behaviour, handling and unsafe medication.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Public and animal safety",
      "label": "Find the current official form, portal or notice for risks from traffic, aggressive behaviour, handling and unsafe medication and record its effective date.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Public and animal safety",
      "label": "Check the applicable eligibility, documents, fees or safety requirements for risks from traffic, aggressive behaviour, handling and unsafe medication; separate official rules from suggestions.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Public and animal safety",
      "label": "Record an official HTTPS source, publication date and last verification date for risks from traffic, aggressive behaviour, handling and unsafe medication; flag unknown information.",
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
