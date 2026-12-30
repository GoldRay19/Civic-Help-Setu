# [NSOC26][level3][feature] Public school transport safety compliance information navigator

## Purpose
Help parents locate official school transport safety requirements, responsible inspection authorities and complaint channels, and prepare a privacy-safe vehicle or route concern report.

## Route
Available through the existing Learn navigation at `/learn/public-school-transport-safety-compliance-navigator`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public records, service availability, fees, schedules, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter children's names, photographs, school IDs, home addresses or routine travel schedules.
- Do not publish driver personal contact details or unverified allegations.
- This navigator does not certify a vehicle or replace an official inspection.

## Verification
Run `npx vitest run src/features/public-school-transport-safety-compliance-navigator/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
