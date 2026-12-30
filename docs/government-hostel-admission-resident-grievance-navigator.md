# [NSOC26][level3][feature] Government hostel admission and resident grievance navigator

## Purpose
Help students and eligible residents understand government hostel admission, renewal, waiting-list information, published selection criteria, fees and resident grievance routes.

## Route
Available through the existing Learn navigation at `/learn/government-hostel-admission-resident-grievance-navigator`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no official records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter student names, roll numbers, identity numbers, caste or income certificates, or personal contact details.
- Do not publish room numbers, resident rosters or security arrangements.
- This navigator does not determine admission, guarantee a hostel seat or replace the official prospectus.

## Verification
Run `npx vitest run src/features/government-hostel-admission-resident-grievance-navigator/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
