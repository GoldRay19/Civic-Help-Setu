export default {
  "id": "municipal-animal-birth-control-service-register",
  "title": "Municipal Animal Birth-Control Programme and Humane Stray-Animal Service Transparency Register",
  "summary": "A verified service register for municipal animal birth-control programme facilities, authorized service providers, published schedules and humane reporting routes. Does not expose feeding locations or encourage residents to handle animals.",
  "focus": "Track official programme facilities, authorized service providers, published schedules and reporting routes for municipal animal birth-control and humane stray-animal services. Separate sterilization, vaccination, injury response and nuisance complaint pathways.",
  "jurisdictionNote": "Programme implementation varies by state, district and municipality. This register records attributable official records only. Do not publish feeder or complainant identifiers.",
  "steps": [
    {
      "title": "Select the local jurisdiction",
      "detail": "Choose the State, district, municipality or ward to view the applicable animal birth-control programme records."
    },
    {
      "title": "Select a service category",
      "detail": "Choose from sterilization, vaccination, injury response or nuisance complaint to filter the relevant facility and provider records."
    },
    {
      "title": "Review facility and provider records",
      "detail": "View official registered facilities, their service areas, verification dates and authorized service provider details."
    },
    {
      "title": "Check published schedules",
      "detail": "View published sterilization and vaccination schedules with coverage areas and timelines."
    },
    {
      "title": "Review reporting routes",
      "detail": "View official humane reporting routes for injured animals, nuisance complaints and emergency veterinary referrals."
    },
    {
      "title": "Generate aggregate service-gap reports",
      "detail": "View summary reports of service gaps across categories and jurisdictions without identifying individual feeders or complainants."
    },
    {
      "title": "Confirm safe-distance and emergency guidance",
      "detail": "Review guidance on maintaining safe distances from animals and emergency veterinary referral procedures."
    }
  ],
  "checklist": [
    "Jurisdiction selected",
    "Service category selected",
    "Facility records verified",
    "Provider records verified",
    "Schedule information reviewed",
    "Reporting routes confirmed",
    "Safe-distance guidance reviewed"
  ],
  "directoryRecordTemplate": [
    {
      "recordType": "Programme identity and jurisdiction",
      "requiredEvidence": [
        "Official asset or notice name",
        "Responsible authority",
        "Geographic scope",
        "Publication or observation date",
        "Official URL",
        "Public enquiry channel"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Facility registration",
      "requiredEvidence": [
        "Facility name and identifier",
        "Responsible authority",
        "Service category (sterilization/vaccination/injury/nuisance)",
        "Geographic service area",
        "Verification date",
        "Authorized service provider details",
        "Official URL"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Authorized service provider",
      "requiredEvidence": [
        "Provider name and identifier",
        "Authorization status",
        "Service categories covered",
        "Geographic service area",
        "Verification date",
        "Official URL"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Published schedule",
      "requiredEvidence": [
        "Schedule title or identifier",
        "Issuing authority",
        "Service category",
        "Geographic coverage",
        "Effective period (start and end dates)",
        "Official URL",
        "Verification date"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Reporting route",
      "requiredEvidence": [
        "Route name or identifier",
        "Purpose (injury response, nuisance complaint, emergency referral)",
        "Contact details (official phone, URL)",
        "Geographic coverage",
        "Operating hours",
        "Verification date"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Safe-distance and emergency guidance",
      "requiredEvidence": [
        "Guidance title or identifier",
        "Source authority",
        "Safe-distance recommendations",
        "Emergency veterinary referral procedure",
        "Official URL",
        "Verification date"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    },
    {
      "recordType": "Service-gap aggregate report",
      "requiredEvidence": [
        "Report generation date",
        "Categories assessed (sterilization, vaccination, injury, nuisance)",
        "Jurisdictions covered",
        "Gap summary (no individual identifiers)",
        "Official source reference",
        "Recommendations for follow-up"
      ],
      "statusOptions": [
        "Generated from attributable records",
        "Partially attributable",
        "Awaiting confirmation",
        "Outdated or superseded"
      ]
    }
  ],
  "decisionPaths": [
    {
      "question": "Is the jurisdiction confirmed?",
      "ifYes": "Proceed to select service category and view records.",
      "ifNo": "Select a State, district, municipality or ward from the official directory.",
      "ifUnknown": "Mark jurisdiction as unconfirmed; request clarification from district administration."
    },
    {
      "question": "Is the service category selected?",
      "ifYes": "Filter records to show only the selected category (sterilization, vaccination, injury response, nuisance complaint).",
      "ifNo": "All categories are shown; use the category filter to narrow results.",
      "ifUnknown": "No filtering applied; view all categories."
    },
    {
      "question": "Are facility records verified?",
      "ifYes": "Display only records with 'Verified from official source' status.",
      "ifNo": "Display records with all statuses; highlight those awaiting confirmation.",
      "ifUnknown": "Mark as awaiting confirmation until verified."
    },
    {
      "question": "Are provider records up to date?",
      "ifYes": "Display records with verification date within the last 12 months.",
      "ifNo": "Display all records; flag those stale (older than 12 months).",
      "ifUnknown": "Flag as stale; request fresh verification from the authority."
    },
    {
      "question": "Is the reporting route official?",
      "ifYes": "Display only routes with verified official contact details.",
      "ifNo": "Display all routes; highlight those without verified contact.",
      "ifUnknown": "Mark as awaiting confirmation; use the authority's published contact channel."
    },
    {
      "question": "Is this an aggregate service-gap report?",
      "ifYes": "Ensure no individual feeder or complainant identifiers are included. Summary must be based on attributable official records only.",
      "ifNo": "No aggregate reporting applied; view individual records.",
      "ifUnknown": "Do not present as an aggregate report until source attribution is confirmed."
    },
    {
      "question": "Does the record contain sensitive location data?",
      "ifYes": "Suppress the sensitive location; display only the service area classification (e.g., ward, zone) without precise coordinates or addresses.",
      "ifNo": "Display the record as-is.",
      "ifUnknown": "Apply suppression precaution; do not expose coordinates or addresses."
    }
  ],
  "faq": [
    {
      "question": "Does this register show live programme status or exact animal locations?",
      "answer": "No. It records attributable official records only. Exact feeder locations, complainant identities and private addresses are never published.",
      "answerKey": "privacy-and-accuracy"
    },
    {
      "question": "Can I use this to report a specific injured animal or feeding location?",
      "answer": "No. Use the official humane reporting routes listed in this register for injured-animal responses. Do not submit feeding locations or personal observations as official records.",
      "answerKey": "reporting-channels"
    },
    {
      "question": "How are service-gap reports generated?",
      "answer": "Aggregate reports are generated from verified official records only. Individual feeder or complainant identifiers are removed. The summary reflects service coverage gaps across categories and jurisdictions.",
      "answerKey": "aggregate-reports"
    },
    {
      "question": "What if a provider listing appears stale (no verification date in over 12 months)?",
      "answer": "The record is flagged as stale. Contact the implementing authority to confirm current status. Do not rely on stale records for decisions.",
      "answerKey": "stale-listings"
    },
    {
      "question": "Can I see duplicate facility entries?",
      "answer": "Yes. The register may show multiple entries for the same facility if they appear under different service categories or verification periods. Cross-reference by facility name and authority.",
      "answerKey": "duplicate-facilities"
    },
    {
      "question": "How is safe-distance guidance determined?",
      "answer": "Safe-distance guidance is based on official WHO and municipal standards for humane stray-animal interaction. It recommends maintaining a safe distance and using designated emergency veterinary referral channels for injured animals.",
      "answerKey": "safe-distance"
    },
    {
      "question": "Who verifies the records in this register?",
      "verification": "Records are verified by the implementing municipal authority, state animal husbandry department, or the published official source. Users should confirm current status with the responsible authority.",
      "answerKey": "verification"
    },
    {
      "question": "Is this register mobile-friendly?",
      "answer": "Yes. The register layout adapts to mobile screens. Category routing, facility lists and aggregate reports are accessible on mobile devices.",
      "answerKey": "mobile-accessibility"
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "A government source identifies the implementing or road-owning agency.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Source date",
      "test": "Publication and effective dates are captured for all records.",
      "failureLabel": "Freshness unknown"
    },
    {
      "rule": "Geographic scope",
      "test": "The source covers the selected locality or road.",
      "failureLabel": "Scope not confirmed"
    },
    {
      "rule": "Revision",
      "test": "Later schedules, transfers and corrections are checked.",
      "failureLabel": "Revision status unknown"
    },
    {
      "rule": "Observation labels",
      "test": "Community observations are separate from official findings.",
      "failureLabel": "Evidence type unclear"
    },
    {
      "rule": "Safety",
      "test": "Urgent hazards are directed to local urgent channels.",
      "failureLabel": "Urgent route missing"
    },
    {
      "rule": "Privacy",
      "test": "Only minimum non-sensitive details are used. No feeder or complainant identifiers.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Correction",
      "test": "Outdated and conflicting records remain flagged.",
      "failureLabel": "Clarification required"
    },
    {
      "rule": "Aggregate reporting",
      "test": "Service-gap reports contain no individual feeder or complainant identifiers.",
      "failureLabel": "Remove personal identifiers"
    },
    {
      "rule": "Staleness",
      "test": "Provider listings older than 12 months are flagged as stale.",
      "failureLabel": "Flag as stale; request confirmation"
    },
    {
      "rule": "Duplicate detection",
      "test": "Facilities appearing under multiple categories or periods are flagged for cross-reference.",
      "failureLabel": "Cross-reference required"
    },
    {
      "rule": "Sensitive location suppression",
      "test": "No precise coordinates or addresses are exposed. Service area is shown at ward or zone level only.",
      "failureLabel": "Suppress sensitive locations"
    }
  ],
  "sourceHints": [
    "National Portal of India: https://www.india.gov.in/ — locate official State/UT and district websites.",
    "National Government Services Portal: https://services.india.gov.in/ — discover public services and departments.",
    "District administration website: identify local implementing agencies and public contact routes.",
    "Municipal corporation or municipality: check local programme notices and municipal road maintenance records.",
    "State animal husbandry or urban development department: verify programme authority and published scope.",
    "Road-owning agency: check road asset registers, maintenance notices and complaint channels.",
    "Use CPGRAMS only for matters within Central Government grievance jurisdiction: https://pgportal.gov.in/.",
    "Do not treat social posts or community reports as official programme or road ownership records."
  ],
  "workflow": {
    "heading": "Build a verified service register enquiry",
    "description": "This session-only builder organises the locality, service category and official records. It does not submit a report or confirm a service outcome.",
    "fields": [
      {
        "name": "jurisdiction",
        "label": "State / district / municipality / ward",
        "type": "text",
        "required": true,
        "placeholder": "Enter State and district/ward"
      },
      {
        "name": "serviceCategory",
        "label": "Service category",
        "type": "select",
        "required": true,
        "options": [
          "Sterilization",
          "Vaccination",
          "Injury response",
          "Nuisance complaint"
        ]
      },
      {
        "name": "facility",
        "label": "Facility name or identifier",
        "type": "text",
        "required": false,
        "placeholder": "Use official facility name"
      },
      {
        "name": "provider",
        "label": "Authorized service provider",
        "type": "text",
        "required": false,
        "placeholder": "Confirm from an official source"
      },
      {
        "name": "status",
        "label": "Record status",
        "type": "select",
        "required": true,
        "options": [
          "Verified from official source",
          "Partially verified",
          "Awaiting confirmation",
          "Outdated or superseded",
          "Stale — requires confirmation"
        ]
      },
      {
        "name": "verificationDate",
        "label": "Verification date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "officialUrl",
        "label": "Official URL",
        "type": "url",
        "required": false,
        "placeholder": "https:// official authority domain"
      },
      {
        "name": "enquiryTopic",
        "label": "Enquiry topic",
        "type": "select",
        "required": true,
        "options": [
          "Confirm facility registration",
          "Find authorized provider",
          "Check published schedule",
          "Review reporting route",
          "Report stale listing",
          "Report duplicate facility",
          "Request safe-distance guidance",
          "Generate aggregate service-gap report"
        ]
      },
      {
        "name": "question",
        "label": "Question for the programme office",
        "type": "textarea",
        "required": false,
        "placeholder": "Describe the missing or conflicting public information"
      },
      {
        "name": "lastChecked",
        "label": "Last checked date",
        "type": "date",
        "required": false,
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm the implementing or road-owning authority using an official source.",
      "Select the service category of interest (sterilization, vaccination, injury response, nuisance complaint).",
      "View facility and provider records filtered by the selected category and jurisdiction.",
      "Check published schedules and verification dates.",
      "Review official reporting routes for the selected service category.",
      "Generate aggregate service-gap reports without identifying individual feeders or complainants.",
      "Confirm safe-distance and emergency veterinary referral guidance.",
      "Recheck current ownership and contact information before acting."
    ]
  },
  "scenarios": [
    {
      "title": "Sterilization programme coverage",
      "response": "Select the jurisdiction and 'Sterilization' category. View registered facilities, their service areas and verification dates. Check published schedules for coverage percentages and timelines."
    },
    {
      "title": "Vaccination schedule inquiry",
      "response": "Select the jurisdiction and 'Vaccination' category. View authorized vaccination providers, their service areas and published vaccination schedules."
    },
    {
      "title": "Injured animal reporting route",
      "response": "Select the jurisdiction and 'Injury response' category. Review official reporting routes for injured animals, including contact details and emergency veterinary referral guidance."
    },
    {
      "title": "Nuisance complaint pathway",
      "response": "Select the jurisdiction and 'Nuisance complaint' category. View official complaint filing routes and published guidance on humane handling."
    },
    {
      "title": "Aggregate service-gap report",
      "response": "Select multiple categories and jurisdictions. The register generates a summary of service gaps based on attributable official records only. No individual feeder or complainant identifiers are included."
    },
    {
      "title": "Stale provider listing detection",
      "response": "Select a jurisdiction and review provider records. Any listing without a verification date within the last 12 months is flagged as stale. Contact the authority to confirm current status."
    },
    {
      "title": "Duplicate facility detection",
      "response": "Select a jurisdiction and review facility records. Facilities appearing under multiple service categories or verification periods are flagged for cross-reference by name and authority."
    },
    {
      "title": "Sensitive location suppression",
      "response": "When viewing facility records, precise coordinates and addresses are suppressed. Only the service area classification (ward, zone or municipality) is displayed."
    },
    {
      "title": "Mobile accessibility",
      "response": "The register layout adapts to mobile screens. Category selection, facility lists, schedule information and aggregate reports are all accessible on mobile devices with proper touch targeting."
    }
  ]
};
