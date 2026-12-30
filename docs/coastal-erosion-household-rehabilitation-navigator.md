# [NSOC26][level3][feature] Coastal erosion affected household rehabilitation service navigator

## Purpose
Guide households seeking official information about coastal erosion assessments, rehabilitation support, relocation procedures and grievance channels.

## Route
Available through the existing Learn navigation at `/learn/coastal-erosion-household-rehabilitation-navigator`. This route uses the repository's auto-discovered learning route modules and does not modify shared navigation or application-shell files.

## Data integrity
- The source register starts empty; no authority records, facility details, dates or outcomes are fabricated.
- Entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official State/UT and local sources.

## Privacy and safety
- Do not enter household names, full addresses, identity numbers, bank details or land-document scans.
- Do not publish exact locations of vulnerable households or temporary accommodation.
- This navigator does not determine eligibility, approve rehabilitation or guarantee compensation.

## Verification
Run `npx vitest run src/features/coastal-erosion-household-rehabilitation-navigator/model.test.js` and `npm run build`. Manually check keyboard navigation, narrow mobile layouts and reduced-motion preferences.
