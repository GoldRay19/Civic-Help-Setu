export default {
  "id": "student-fellowship-recommendation-letter-request",
  "title": "Student Public Fellowship Recommendation Letter Request Guide",
  "summary": "Plan a respectful recommendation request with programme requirements, supporting material and follow-up tracking.",
  "focus": "Helps students prepare a request to an eligible referee; it does not create or impersonate a letter or guarantee agreement.",
  "jurisdictionNote": "Fellowship programmes define referee eligibility, format, submission method and deadlines. Institution and referee policies may add requirements.",
  "steps": [
    {
      "title": "Read the fellowship call for referee eligibility and submission method.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Select a referee familiar with relevant academic or project work.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Check deadline and whether the referee submits directly.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Prepare a concise CV, statement and programme details.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Send a personalised request with adequate notice and an easy decline option.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Thank the referee and track confirmation without requesting account credentials.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Record fellowship name and deadline",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-2",
      "label": "Verify referee eligibility and letter format",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-3",
      "label": "Select a suitable referee",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-4",
      "label": "Prepare CV and relevant work summary",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-5",
      "label": "Send request with programme details",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-6",
      "label": "Track confirmation and send a courteous reminder",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    }
  ],
  "scenarios": [
    {
      "title": "Portal asks for referee email before application",
      "response": "Confirm the referee's consent before entering their contact details."
    },
    {
      "title": "Referee cannot meet the deadline",
      "response": "Ask the programme whether an alternate referee or revised submission is permitted."
    },
    {
      "title": "A sealed or direct submission is required",
      "response": "Follow the programme process; do not edit a confidential letter without permission."
    }
  ],
  "sourceHints": [
    "National Scholarship Portal: https://scholarships.gov.in/",
    "Use the fellowship provider's official call and institution recommendation policy."
  ],
  "workflow": {
    "heading": "Prepare a safe enquiry record",
    "description": "This session-only worksheet does not contact an authority or submit a request. Do not enter sensitive identifiers.",
    "fields": [
      {
        "name": "fellowship",
        "label": "Fellowship / programme name",
        "type": "text",
        "required": true
      },
      {
        "name": "deadline",
        "label": "Recommendation deadline",
        "type": "date",
        "required": true
      },
      {
        "name": "role",
        "label": "Referee role",
        "type": "select",
        "required": true,
        "options": [
          "Faculty member",
          "Project supervisor",
          "Employer / mentor",
          "Other eligible referee"
        ]
      },
      {
        "name": "method",
        "label": "Submission method",
        "type": "select",
        "required": true,
        "options": [
          "Direct portal email",
          "Uploaded by applicant",
          "Sealed / institution submission",
          "Not confirmed"
        ]
      },
      {
        "name": "url",
        "label": "Official programme URL (optional)",
        "type": "url",
        "required": false
      }
    ],
    "nextSteps": [
      "Ask for consent before sharing a referee's contact details.",
      "Never request passwords, OTPs or access to a referee's email account.",
      "Respect confidential letter procedures and the programme deadline."
    ]
  }
};
