export default {
  "id": "6998",
  "title": "[NSOC26][level2][feature] Blood Donation Camp Verification and Volunteer Information Hub",
  "summary": "Help residents check whether a blood donation camp is announced by a recognised organiser or licensed blood centre, and find safe volunteer information without exposing donor or patient data.",
  "focus": "A camp listing does not confirm medical suitability, blood-component stock or current operational status. Donor eligibility and collection decisions belong to qualified medical staff and the responsible blood centre.",
  "jurisdictionNote": "Camp permissions, organiser identity, blood-centre licensing and local arrangements must be checked with the competent State/UT blood transfusion council, licensing authority or listed blood centre. Do not treat social posts as verification.",
  "steps": [
    {
      "title": "Identify the service and responsible party",
      "detail": "Identify the camp organiser, venue, date, public contact and the blood centre responsible for collection. A volunteer post alone is not proof of authorisation."
    },
    {
      "title": "Locate the current official record",
      "detail": "Check the associated blood centre against the relevant official regulator or State Blood Transfusion Council listing, and confirm the licence/registration details with the authority."
    },
    {
      "title": "Verify the relevant details",
      "detail": "Contact the listed blood centre using a verified official number or website to confirm that it is aware of the camp, the organiser and the current event details."
    },
    {
      "title": "Check safety and eligibility boundaries",
      "detail": "Review the camp's public information: collection venue, qualified staff, infection-control arrangements, donor screening process and emergency referral plan. Ask the centre if details are missing."
    },
    {
      "title": "Prepare only what is required",
      "detail": "For volunteering, ask the organiser about non-clinical roles, training, age/eligibility requirements and privacy expectations. Do not perform screening, collection or clinical tasks unless qualified and authorised."
    },
    {
      "title": "Follow the authorised process",
      "detail": "On the day, follow the blood centre's medical team's instructions. Donor eligibility, deferral and collection decisions must be made by qualified staff; do not publish donor lists or patient requests."
    }
  ],
  "checklist": [
    {
      "id": "check-1",
      "label": "Camp organiser and public contact identified",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-2",
      "label": "Responsible licensed blood centre identified",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-3",
      "label": "Centre licence/registration checked with official authority",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-4",
      "label": "Camp date, venue and organiser confirmed directly by centre",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-5",
      "label": "Qualified medical staff and donor screening arrangements clarified",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-6",
      "label": "Volunteer role and training requirements confirmed",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-7",
      "label": "Privacy and consent arrangements reviewed",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    },
    {
      "id": "check-8",
      "label": "No donor/patient identity or medical data shared publicly",
      "detail": "Confirm this from the current official notice or competent authority; do not publish personal or medical details."
    }
  ],
  "scenarios": [
    {
      "title": "Camp cannot be confirmed by the blood centre",
      "response": "Do not promote the event as verified. Contact the competent State/UT authority or blood centre and wait for confirmation from an official channel."
    },
    {
      "title": "A volunteer is asked to conduct screening or collection",
      "response": "Decline clinical tasks unless appropriately qualified and authorised. Refer the request to the blood centre's medical team."
    },
    {
      "title": "A public post requests named donors or patient details",
      "response": "Avoid posting personal or medical information. Direct people to the responsible licensed blood centre's secure official process."
    }
  ],
  "sourceHints": [
    "eRaktKosh: https://eraktkosh.mohfw.gov.in/ — official blood-bank and blood availability information; listings do not guarantee live stock or camp authorisation.",
    "National AIDS Control Organisation: https://naco.gov.in/ — official blood safety and programme information; confirm current guidance and responsible authority.",
    "Relevant State Blood Transfusion Council / State licensing authority — use its official website or regulator directory to verify the responsible centre."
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
        "label": "District / city",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "organiser",
        "label": "Camp organiser name",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "venue",
        "label": "Public venue / facility",
        "type": "text",
        "required": false,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "campDate",
        "label": "Announced camp date",
        "type": "date",
        "required": false
      },
      {
        "name": "bloodCentre",
        "label": "Responsible blood centre",
        "type": "text",
        "required": true,
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "verification",
        "label": "Confirmation received from centre",
        "type": "select",
        "required": true,
        "options": [
          "Not contacted",
          "Awaiting response",
          "Confirmed by official centre channel",
          "Could not verify",
          "Details conflict"
        ],
        "placeholder": "Enter only non-sensitive preparation details"
      },
      {
        "name": "volunteerRole",
        "label": "Non-clinical volunteer role",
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
