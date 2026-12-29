export default {
  "id": "6995",
  "title": "[NSOC26][level2][feature] Government Hospital OPD Registration and Appointment Guide",
  "summary": "Prepare an outpatient-department visit by identifying the responsible government hospital, checking its current registration channel and organising appointment and follow-up questions.",
  "focus": "OPD registration channels, department availability, appointment slots, referral rules and charges vary by hospital and State/UT. The guide does not book appointments or confirm real-time queue/doctor availability.",
  "jurisdictionNote": "Confirm the hospital's official patient information and the relevant State/UT health department or eHospital service. Do not infer OPD hours, fees, doctor availability or walk-in rules from old or third-party listings.",
  "steps": [
    {
      "title": "Identify the responsible authority",
      "detail": "Identify the government hospital, location, OPD department/specialty and whether the visit is new or a follow-up."
    },
    {
      "title": "Confirm the current official process",
      "detail": "Open the hospital's official website or a government appointment portal currently used by that facility. Confirm that the hospital and department are supported before creating an account."
    },
    {
      "title": "Obtain the required instructions",
      "detail": "Read the hospital's current OPD registration instructions, accepted appointment method, referral requirements and any published patient-document checklist."
    },
    {
      "title": "Protect sensitive information",
      "detail": "Prepare only the records the hospital asks for. Keep health records and identity documents private and do not enter them into this guide or share OTPs with agents."
    },
    {
      "title": "Submit or register through the authority",
      "detail": "Book or register only through the hospital's official channel where available. Save the appointment acknowledgement and confirm whether walk-in registration is also accepted."
    },
    {
      "title": "Verify the outcome and follow up",
      "detail": "Before travel, reconfirm the department, appointment date, reporting instructions and accessibility needs directly with the hospital. For urgent or emergency symptoms, use the hospital's emergency service rather than an OPD appointment."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Hospital and OPD department identified",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-2",
      "label": "Official appointment/registration channel confirmed",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-3",
      "label": "New or follow-up visit requirements checked",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-4",
      "label": "Referral and document rules verified with hospital",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-5",
      "label": "Appointment acknowledgement retained privately",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-6",
      "label": "Reporting time and location reconfirmed",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-7",
      "label": "Accessibility or assistance needs communicated through official channel",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    },
    {
      "id": "check-8",
      "label": "Emergency route understood separately from routine OPD",
      "detail": "Confirm with the responsible official authority; keep personal, medical or financial records private."
    }
  ],
  "scenarios": [
    {
      "title": "Hospital is not listed in the appointment portal",
      "response": "Contact the hospital registration desk or State/UT health department using a published official contact. Do not assume the hospital offers online booking."
    },
    {
      "title": "No appointment slots are displayed",
      "response": "Check the hospital's published walk-in or alternate registration instructions. A blank calendar is not confirmation that the department is closed."
    },
    {
      "title": "Patient needs urgent care",
      "response": "Do not wait for an OPD slot. Follow the hospital's emergency instructions or contact local emergency services as appropriate."
    }
  ],
  "sourceHints": [
    "eHospital: https://ehospital.gov.in/ — government hospital digital services; confirm whether the selected facility and OPD are currently supported.",
    "Ministry of Health and Family Welfare: https://mohfw.gov.in/ — official national health information and links to State/UT health authorities.",
    "The hospital's own official website and State/UT health department remain the primary sources for local OPD hours, departments and appointment rules."
  ],
  "workflow": {
    "heading": "Prepare an OPD / pension update enquiry",
    "description": "This local preparation session does not book a hospital appointment, access a medical record, change a bank account or check pension payment status. Never enter patient identifiers, account numbers, Aadhaar, OTPs, PINs, passwords or bank credentials.",
    "fields": [
      {
        "name": "state",
        "label": "State / UT",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "district",
        "label": "District / city",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "hospital",
        "label": "Government hospital name",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "department",
        "label": "OPD department / specialty",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "visitType",
        "label": "Visit type",
        "type": "select",
        "required": true,
        "options": [
          "New registration",
          "Follow-up",
          "Referral",
          "Not sure"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "channel",
        "label": "Official registration channel",
        "type": "select",
        "required": true,
        "options": [
          "Hospital counter",
          "Official hospital portal",
          "Government appointment portal",
          "Telephone enquiry",
          "Not yet confirmed"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "appointmentDate",
        "label": "Appointment date (if confirmed)",
        "type": "date",
        "required": false
      }
    ],
    "nextSteps": [
      "Verify the current process with the hospital or pension disbursing authority for the exact location and scheme.",
      "Use only an official secure portal, counter or verified contact channel for submission.",
      "Retain acknowledgement and reference details privately; do not share credentials with agents.",
      "If an urgent medical or financial safety issue exists, use the authority's published urgent route rather than waiting on this guide."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary hospital, State/UT health, pension department, treasury or bank sources. Record jurisdiction, exact URL, publication/effective date and last-verified date. Do not claim live appointment or payment status.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect patient health data, account numbers, Aadhaar, OTPs, PINs, passwords or bank credentials."
  }
};
