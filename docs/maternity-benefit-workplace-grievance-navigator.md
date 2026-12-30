# [NSOC26][level3][feature] Maternity benefit application and workplace grievance navigator

## Purpose
Help workers understand maternity benefit pathways, identify documents to confirm, prepare employer communication and locate official workplace grievance channels.

## Route
Available through the existing Learn navigation at `/learn/maternity-benefit-workplace-grievance-navigator`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no authority records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter pregnancy details, medical records, diagnosis, identity numbers, bank details or employer login credentials.
- Do not publish names or personal details of workers or workplace complainants.
- This guide does not determine legal entitlement, calculate benefit amounts or replace advice from a competent authority.

## Verification
Run `npx vitest run src/features/maternity-benefit-workplace-grievance-navigator/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
