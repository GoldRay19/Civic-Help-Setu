# [NSOC26][level3][feature] Public mangrove protection violation reporting and authority routing

## Purpose
Help residents prepare a safe, factual report about suspected damage to protected mangrove areas and identify the responsible forest, coastal or local authority.

## Route
Available through the existing Learn navigation at `/learn/mangrove-protection-reporting-authority-routing`. This route uses the repository's auto-discovered learning route modules and does not modify shared navigation or application-shell files.

## Data integrity
- The source register starts empty; no authority records, facility details, dates or outcomes are fabricated.
- Entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official State/UT and local sources.

## Privacy and safety
- Do not publish exact coordinates, access paths or sensitive habitat features that could facilitate disturbance.
- Do not enter restricted, tidal or unsafe areas to gather evidence.
- Do not identify private individuals or label an allegation as a confirmed violation without an official finding.

## Verification
Run `npx vitest run src/features/mangrove-protection-reporting-authority-routing/model.test.js` and `npm run build`. Manually check keyboard navigation, narrow mobile layouts and reduced-motion preferences.
