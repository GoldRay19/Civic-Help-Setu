# [NSOC26][level3][feature] Disaster compensation application evidence and appeal planner

## Purpose
Help applicants organise official disaster relief or compensation requirements, inspection records, acknowledgement receipts and correction or appeal questions.

## Route
Available through the existing Learn navigation at `/learn/disaster-compensation-evidence-appeal-planner`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public asset, authority, route, schedule, programme or outcome data is fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Never enter Aadhaar, PAN, bank account numbers, OTPs, passwords or full household identifiers.
- Do not upload damage photographs that reveal sensitive personal documents or exact household security details.
- The planner does not determine eligibility, approve claims or guarantee compensation.

## Verification
Run `npx vitest run src/features/disaster-compensation-evidence-appeal-planner/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
