export default {
  "id": "kisan-credit-card-interest-subvention-renewal-terms",
  "title": "Kisan Credit Card Interest Subvention and Renewal Terms Explainer",
  "summary": "Understand which KCC interest terms apply to a loan account, what renewal checks may be required and where to verify scheme-year benefits.",
  "focus": "Understand which KCC interest terms apply to a loan account, what renewal checks may be required and where to verify scheme-year benefits.",
  "jurisdictionNote": "KCC lending and interest-support terms can change by financial year, lender, borrower category, crop, limit and scheme circular. Confirm the current Government of India notification and the bank's written sanction / account statement.",
  "steps": [
    {
      "title": "Identify the lending bank, KCC account type, sanctioned limit and applicable financial year.",
      "detail": "Check the current notice or instructions published by the responsible authority. Keep a copy and verify its date and jurisdiction."
    },
    {
      "title": "Ask the bank for the current interest rate, benchmark or scheme reference and any prompt-repayment condition in writing.",
      "detail": "Use the official government publication channel; do not rely solely on forwarded screenshots or unofficial summaries."
    },
    {
      "title": "Distinguish the base lending rate from any eligible interest subvention or prompt-repayment incentive shown separately.",
      "detail": "Compare the relevant particulars with records you are lawfully entitled to access. Do not share unnecessary identity or account numbers."
    },
    {
      "title": "Check renewal date, drawing-power review, land / crop information and other documents required by the bank.",
      "detail": "Confirm the applicable procedure, competent office and time limit from the current official rules."
    },
    {
      "title": "Compare account entries with the applicable scheme-year circular and the bank's statement; do not assume an earlier year's benefit continues unchanged.",
      "detail": "Keep original records secure and submit only copies or information specifically required by the authority."
    },
    {
      "title": "Raise a written reconciliation request with the branch and use the bank's grievance process if the calculation remains unclear.",
      "detail": "Retain the acknowledgement and use the published follow-up or appeal channel."
    }
  ],
  "checklist": [
    {
      "id": "task-1",
      "label": "Identify bank, KCC product and financial year",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-2",
      "label": "Obtain current sanction terms and applicable rate in writing",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-3",
      "label": "Separate base interest from any eligible incentive",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-4",
      "label": "Check repayment dates and eligibility conditions",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-5",
      "label": "Confirm renewal / review date and required documents",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    },
    {
      "id": "task-6",
      "label": "Save bank statement and written clarification",
      "detail": "Confirm this item against current official instructions. Keep personal records private and collect only what the authority requires."
    }
  ],
  "scenarios": [
    {
      "title": "Interest rate differs from a prior year",
      "response": "Ask the bank which current circular, benchmark and sanction term applies to the present period."
    },
    {
      "title": "Prompt-repayment benefit is not reflected",
      "response": "Check repayment posting dates and scheme-year eligibility conditions with the branch."
    },
    {
      "title": "Renewal is pending",
      "response": "Ask the bank for its current KCC review checklist and submit through the branch's official channel."
    }
  ],
  "sourceHints": [
    "Use the Department of Agriculture and Farmers Welfare's current KCC / interest subvention notifications and official scheme guidance.",
    "Confirm account-specific terms with the lending bank; use RBI / bank grievance channels for unresolved service complaints."
  ],
  "workflow": {
    "heading": "Prepare a local action plan",
    "description": "Enter only non-sensitive details to organise your next step. This form runs in the current page session; it does not submit an application, complaint or payment.",
    "fields": [
      {
        "name": "bank",
        "label": "Lending bank / branch district",
        "type": "text",
        "required": true
      },
      {
        "name": "year",
        "label": "Financial year to check",
        "type": "text",
        "required": true
      },
      {
        "name": "matter",
        "label": "KCC matter",
        "type": "select",
        "required": true,
        "options": [
          "Interest rate",
          "Interest subvention",
          "Prompt-repayment incentive",
          "Renewal / review",
          "Account statement mismatch"
        ]
      },
      {
        "name": "renewalDate",
        "label": "Renewal / review date",
        "type": "date",
        "required": false
      },
      {
        "name": "reference",
        "label": "Non-sensitive sanction / query reference",
        "type": "text",
        "required": false
      }
    ],
    "nextSteps": [
      "Obtain the applicable financial-year notification and written bank sanction terms.",
      "Ask the branch to explain the base rate and each eligible benefit separately.",
      "Submit a written account reconciliation or renewal request and keep the bank acknowledgement."
    ]
  }
};
