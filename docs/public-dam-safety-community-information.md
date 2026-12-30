# [NSOC26][level3][feature] Public dam safety notice and downstream community information hub

## Purpose
Organise officially issued dam safety notices, public reservoir advisories, downstream authority contacts and preparedness information with clear expiry and supersession handling.

## Route
Available through the existing Learn navigation at `/learn/public-dam-safety-community-information`. This route uses the repository's auto-discovered learning route modules and does not modify shared navigation or application-shell files.

## Data integrity
- The source register starts empty; no authority records, facility details, dates or outcomes are fabricated.
- Entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official State/UT and local sources.

## Privacy and safety
- Do not publish control-room information, operating procedures, security layouts or non-public infrastructure details.
- Do not infer or predict dam releases, water levels, gate operations or response times.
- For an immediate public safety alert, follow the current official authority instructions; this hub is not an emergency alert system.

## Verification
Run `npx vitest run src/features/public-dam-safety-community-information/model.test.js` and `npm run build`. Manually check keyboard navigation, narrow mobile layouts and reduced-motion preferences.
