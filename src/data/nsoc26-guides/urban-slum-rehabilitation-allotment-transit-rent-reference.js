export default {
  "id": "urban-slum-rehabilitation-allotment-transit-rent-reference",
  "title": "Urban Slum Rehabilitation Allotment and Transit-Rent Entitlement Reference",
  "summary": "Organise questions and documents about rehabilitation eligibility, allotment status and transit-rent records under the applicable urban redevelopment scheme.",
  "focus": "Organise questions and documents about rehabilitation eligibility, allotment status and transit-rent records under the applicable urban redevelopment scheme.",
  "jurisdictionNote": "Slum rehabilitation frameworks are State- and city-specific. Eligibility, cut-off dates, annexures, project authorities, transit arrangements and rent provisions must be verified against the applicable scheme and project orders.",
  "steps": [
    {
      "title": "Identify the city, rehabilitation scheme, project and designated implementing authority.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "Locate the official project notice, eligibility criteria, cut-off date and published annexure or eligible-person list, if available.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Check how the authority defines residence, occupancy, documentary proof and any appeal or verification stage.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Review allotment or transit-accommodation communication and compare names, unit references and conditions privately.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "Check the applicable transit-rent order, payment schedule, deductions and grievance route; do not rely on informal estimates.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "Submit a written discrepancy or status request to the competent project / rehabilitation office and keep the receipt.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify scheme, project and implementing authority",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Find current official eligibility and cut-off rules",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Check relevant published survey / annexure reference",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Review allotment or transit-accommodation communication",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Verify transit-rent terms from applicable order",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save representations, receipts and official replies",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Name is missing from a published list",
      "response": "Use the notified verification or grievance procedure and ask what evidence is accepted."
    },
    {
      "title": "Transit rent is delayed or differs from an informal promise",
      "response": "Compare the payment record with the current project order and request a written calculation from the authority."
    },
    {
      "title": "Allotment details do not match the communication",
      "response": "Raise the specific discrepancy with the implementing authority before relying on an unofficial correction agent."
    }
  ],
  "sourceHints": [
    "Use the State housing / urban development department and the city's official slum rehabilitation or redevelopment authority.",
    "Check project-specific government resolutions, orders, eligibility annexures and official grievance instructions."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "name": "city",
        "label": "City / project locality",
        "type": "text",
        "required": true
      },
      {
        "name": "scheme",
        "label": "Scheme / project name",
        "type": "text",
        "required": true
      },
      {
        "name": "stage",
        "label": "Matter to check",
        "type": "select",
        "required": true,
        "options": [
          "Eligibility / survey record",
          "Allotment status",
          "Transit accommodation",
          "Transit-rent payment",
          "Correction / grievance"
        ]
      },
      {
        "name": "order",
        "label": "Relevant order / notice date",
        "type": "date",
        "required": false
      },
      {
        "name": "reference",
        "label": "Non-sensitive project reference",
        "type": "text",
        "required": false
      }
    ],
    "nextSteps": [
      "Obtain the applicable scheme and project order from the responsible authority.",
      "Compare the relevant eligibility, allotment or transit-rent record with the official criteria.",
      "Submit a written query or grievance and retain the acknowledgement and response."
    ]
  }
};
