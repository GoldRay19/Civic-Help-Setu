export default {
  "id": "6999",
  "title": "[NSOC26][level2][feature] Government School Admission Age and Document Checklist",
  "summary": "Help families prepare a government-school admission enquiry by checking the correct class, academic year, State/UT rule, age-cut-off notification and required records.",
  "focus": "Age eligibility and admission rules can vary by State/UT, class, academic year, school category and notified exceptions. Never calculate eligibility from an assumed universal cut-off.",
  "jurisdictionNote": "Confirm the current academic year's official State/UT education department and school admission notification. Age calculation dates, relaxation categories, neighbourhood criteria and documents may differ.",
  "steps": [
    {
      "title": "Identify the service and responsible party",
      "detail": "Identify the State/UT, district, school category, class sought and academic year before checking eligibility."
    },
    {
      "title": "Locate the current official record",
      "detail": "Locate the current admission circular issued by the State/UT education department or competent school authority. Confirm the applicable age reference date and any notified relaxation or exception."
    },
    {
      "title": "Verify the relevant details",
      "detail": "Calculate the child's age only against the exact official reference date and rule for the selected class. If the notice is unclear, ask the school or education office for written clarification."
    },
    {
      "title": "Check safety and eligibility boundaries",
      "detail": "Check whether the school is government-run, aided, special-category or governed by a separate admission process. Do not apply a private-school or another State's criteria by assumption."
    },
    {
      "title": "Prepare only what is required",
      "detail": "Prepare only the documents named in the current notice, such as age evidence, residence details or previous-school records where applicable. Confirm accepted alternatives with the school."
    },
    {
      "title": "Follow the authorised process",
      "detail": "Submit the admission enquiry/application through the official school or department channel and retain the acknowledgement. The guide does not reserve a seat or determine admission."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "State/UT, district, school category and academic year selected",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-2",
      "label": "Current official admission notice located",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-3",
      "label": "Age cut-off date and class-specific rule confirmed",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-4",
      "label": "Any official relaxation or exception checked",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-5",
      "label": "School management category and admission authority identified",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-6",
      "label": "Required documents and accepted alternatives confirmed",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-7",
      "label": "Official application/enquiry channel identified",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-8",
      "label": "Acknowledgement and follow-up contact retained privately",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    }
  ],
  "scenarios": [
    {
      "title": "Age falls near the cut-off",
      "response": "Do not round age or rely on informal advice. Ask the school or education department to apply the exact notified reference date and any published exception."
    },
    {
      "title": "Birth record has a spelling/date discrepancy",
      "response": "Ask the competent registrar or issuing authority about the official correction process. Do not alter or fabricate supporting documents."
    },
    {
      "title": "School says no seats are available",
      "response": "Request information on the published admission process, waiting list or designated education office. Do not treat an informal promise as an admission offer."
    }
  ],
  "sourceHints": [
    "Ministry of Education: https://www.education.gov.in/ — central policy context; admission age and implementation are generally notified by the competent State/UT authority.",
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT education services.",
    "UDISE+: https://udiseplus.gov.in/ — education system information; not a substitute for the current school admission notification."
  ],
  "workflow": {
    "heading": "Prepare an admission / camp verification enquiry",
    "description": "This session is a preparation aid only. It does not determine admission eligibility, verify a camp in real time, assess donor suitability or register a volunteer. Do not enter identity numbers, donor/patient medical details, OTPs or passwords.",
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
        "label": "District",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "schoolCategory",
        "label": "School category",
        "type": "select",
        "required": true,
        "options": [
          "Government primary",
          "Government upper-primary",
          "Government secondary",
          "Government senior-secondary",
          "Other / confirm"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "class",
        "label": "Class sought",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "academicYear",
        "label": "Academic year",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "dob",
        "label": "Date of birth (optional; do not upload certificate)",
        "type": "date",
        "required": false
      },
      {
        "name": "noticeUrl",
        "label": "Official admission notice URL",
        "type": "text",
        "required": false,
        "placeholder": "Enter only non-sensitive preparation details"
      }
    ],
    "nextSteps": [
      "Confirm the competent State/UT and local authority for the selected service.",
      "Open the current official notice or regulator listing and record its URL and date checked.",
      "Contact the responsible school, organiser or licensed facility through a verified official channel.",
      "Keep any acknowledgement and personal reference details private; use the authority's secure process for follow-up."
    ]
  },
  "maintainerVerification": {
    "sourcePolicy": "Use primary State/UT education, regulator, licensed blood-centre or competent authority records. Record exact URL, jurisdiction, publication/effective date and last-verified date. Do not label an event or eligibility rule verified without primary evidence.",
    "lastVerified": null,
    "liveStatusConnected": false,
    "privacy": "Do not collect or publish child identity records, donor lists, patient data, medical details, OTPs or credentials."
  }
};
