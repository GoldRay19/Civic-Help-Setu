# [NSOC26][level3][feature] Government apprenticeship stipend delay and employer escalation planner

## Purpose
Help apprentices organise stipend payment records, identify the responsible training or employer authority and prepare a documented grievance for delayed, partial or disputed payments.

## Route
Available through the existing Learn navigation at `/learn/government-apprenticeship-stipend-escalation-planner`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no official records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter bank account numbers, UPI identifiers, passwords, OTPs or full apprentice identity numbers.
- Do not publish employer allegations without a documented factual basis.
- This planner does not calculate legal dues, confirm attendance or guarantee stipend payment.

## Verification
Run `npx vitest run src/features/government-apprenticeship-stipend-escalation-planner/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
