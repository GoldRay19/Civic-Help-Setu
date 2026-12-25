export default {
  "id": "government-school-transfer-admission-enquiry",
  "title": "Public Government School Transfer Admission Enquiry Checklist",
  "summary": "Prepare a school-transfer enquiry covering jurisdiction, seat availability, grade placement, records and admission authority.",
  "focus": "Separates within-school transfer, inter-school transfer and inter-district movement; placement depends on State rules, school capacity and learner records.",
  "jurisdictionNote": "Government school transfer procedures are administered by State/UT education departments and local authorities. Age, grade, catchment, documents and seat rules vary.",
  "steps": [
    {
      "title": "Identify the current and proposed school and managing authority.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Check the State education department's current transfer instructions.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Ask the receiving school about grade placement and seat availability.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Confirm transfer certificate, previous records and address proof requirements.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Ask about special circumstances through the appropriate office.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    },
    {
      "title": "Keep written acknowledgement and follow up with the block or district education office.",
      "detail": "Check the current instructions issued by the responsible authority for your jurisdiction."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify current and proposed school",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-2",
      "label": "Confirm State / district / block jurisdiction",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-3",
      "label": "Check current admission and transfer circular",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-4",
      "label": "Ask about seat and grade placement",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-5",
      "label": "Prepare transfer certificate and academic records if required",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    },
    {
      "id": "task-6",
      "label": "Save acknowledgement and follow-up contact",
      "detail": "Confirm this using a current official source and retain only necessary evidence."
    }
  ],
  "scenarios": [
    {
      "title": "Receiving school says no seat is available",
      "response": "Ask the designated block or district education office about the official placement process."
    },
    {
      "title": "Transfer certificate is delayed",
      "response": "Request documented status and check the department's escalation route."
    },
    {
      "title": "Student is moving across States",
      "response": "Ask the receiving State how it maps grade, curriculum and prior academic records."
    }
  ],
  "sourceHints": [
    "Department of School Education and Literacy: https://dsel.education.gov.in/",
    "Use the State/UT School Education Department and district education office for current instructions."
  ],
  "workflow": {
    "heading": "Prepare a safe enquiry record",
    "description": "This session-only worksheet does not contact an authority or submit a request. Do not enter sensitive identifiers.",
    "fields": [
      {
        "name": "state",
        "label": "State / Union Territory",
        "type": "text",
        "required": true
      },
      {
        "name": "district",
        "label": "District / block",
        "type": "text",
        "required": true
      },
      {
        "name": "transfer",
        "label": "Transfer type",
        "type": "select",
        "required": true,
        "options": [
          "Within same school system",
          "Inter-school, same district",
          "Inter-district, same State",
          "Interstate transfer"
        ]
      },
      {
        "name": "grade",
        "label": "Current / proposed grade",
        "type": "text",
        "required": true
      },
      {
        "name": "year",
        "label": "Academic year",
        "type": "text",
        "required": true
      }
    ],
    "nextSteps": [
      "Do not enter a child's full name, date of birth, student ID or home address here.",
      "Confirm official age, grade and seat rules for the current academic year.",
      "Use the school or education office's official channel for child-specific records."
    ]
  }
};
