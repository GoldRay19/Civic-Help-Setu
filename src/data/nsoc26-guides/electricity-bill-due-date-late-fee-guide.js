export default {
  "id": "electricity-bill-due-date-late-fee-guide",
  "title": "Public Electricity Bill Due Date and Late Fee Explanation Guide",
  "summary": "Explain where to find the bill due date and late-payment charge and how to verify them with the utility.",
  "focus": "Distinguishes bill issue date, due date, arrears, late-payment surcharge and other line items. It does not calculate or collect a payment.",
  "jurisdictionNote": "Electricity billing rules and charge names vary by State regulator and distribution licensee. Use the current tariff order, supply code and bill explanation published by the responsible utility.",
  "steps": [
    {
      "title": "Identify the distribution company and consumer category shown on the bill.",
      "detail": "Use the utility's official website and current bill."
    },
    {
      "title": "Locate the bill date, due date, current charges, arrears and any late-payment surcharge separately.",
      "detail": "Do not treat the issue date as the due date."
    },
    {
      "title": "Open the utility's official tariff, billing FAQ or current supply-code explanation.",
      "detail": "Check the current version for the correct consumer category."
    },
    {
      "title": "Check whether the due date is affected by a holiday, revised bill or correction notice.",
      "detail": "Use notices published by the distribution utility."
    },
    {
      "title": "For a disputed surcharge, ask the utility for the calculation basis and tariff reference.",
      "detail": "Keep the bill and official enquiry acknowledgement."
    },
    {
      "title": "Use only the utility's verified payment channel; this guide does not process payments.",
      "detail": "Avoid payment links in unsolicited messages."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify the distribution utility and consumer category",
      "detail": "Confirm from the current bill."
    },
    {
      "id": "task-2",
      "label": "Find the bill issue date and due date",
      "detail": "Record the dates exactly as printed."
    },
    {
      "id": "task-3",
      "label": "Separate current charges from arrears and adjustments",
      "detail": "Review each line item."
    },
    {
      "id": "task-4",
      "label": "Locate any late-payment surcharge and its stated basis",
      "detail": "Check the current utility explanation."
    },
    {
      "id": "task-5",
      "label": "Compare the charge with official utility guidance",
      "detail": "Use the applicable tariff or supply code."
    },
    {
      "id": "task-6",
      "label": "Save the bill and official complaint acknowledgement securely",
      "detail": "Do not publish consumer or account identifiers."
    }
  ],
  "scenarios": [
    {
      "title": "Due date differs from prior bill",
      "response": "Check the current bill and utility notice; billing cycles may change."
    },
    {
      "title": "Late fee appears despite timely payment",
      "response": "Ask the utility to trace the payment posting date through its official helpdesk."
    },
    {
      "title": "Message threatens immediate disconnection",
      "response": "Verify directly with the utility; avoid unsolicited links and phone numbers."
    }
  ],
  "sourceHints": [
    "Use the distribution utility's official website for bill explanations and consumer helpdesk details.",
    "Use the State Electricity Regulatory Commission's official tariff orders for the applicable charge framework."
  ],
  "workflow": {
    "heading": "Prepare a billing enquiry",
    "description": "Enter only non-sensitive details to organise your question. This form stays in the current page session and does not process a bill or payment.",
    "fields": [
      {
        "name": "utility",
        "label": "Distribution utility / State",
        "type": "text",
        "required": true,
        "placeholder": ""
      },
      {
        "name": "billDate",
        "label": "Bill issue date",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "dueDate",
        "label": "Due date shown on bill",
        "type": "date",
        "required": false,
        "placeholder": ""
      },
      {
        "name": "lineItem",
        "label": "Charge to understand",
        "type": "select",
        "required": true,
        "options": [
          "Current charges",
          "Arrears",
          "Late-payment surcharge",
          "Adjustment",
          "Due date or payment posting"
        ],
        "placeholder": ""
      }
    ],
    "nextSteps": [
      "Confirm the utility and consumer category shown on the bill.",
      "Compare each line item with the current official utility explanation or tariff reference.",
      "Raise a billing query through the verified utility channel if the amount or due date appears incorrect."
    ]
  }
};
