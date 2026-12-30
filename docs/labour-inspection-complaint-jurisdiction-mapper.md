# [NSOC26][level3][feature] Labour inspection complaint preparation and jurisdiction mapper

## Purpose
Help workers organise concerns about wages, safety, working conditions and establishments, and identify the labour authority based on State, sector and establishment type.

## Route
Available through the existing Learn navigation at `/learn/labour-inspection-complaint-jurisdiction-mapper`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no authority records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not publish worker names, phone numbers, identity numbers, payroll records or private employment documents.
- Do not enter passwords, OTPs or employer portal credentials.
- This mapper provides preparation guidance and does not file a complaint, initiate an inspection or determine a legal violation.

## Verification
Run `npx vitest run src/features/labour-inspection-complaint-jurisdiction-mapper/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
