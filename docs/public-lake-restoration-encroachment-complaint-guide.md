# [NSOC26][level3][feature] Public lake restoration and waterbody encroachment complaint guide

## Purpose
Help residents identify the authority responsible for a public waterbody and prepare factual complaints about pollution, obstruction or suspected encroachment.

## Route
Available through the existing Learn navigation at `/learn/public-lake-restoration-encroachment-complaint-guide`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public records, service availability, fees, schedules, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not publish private landholder details, personal addresses or unverified accusations.
- Do not enter restricted waterbody areas or unsafe banks to gather evidence.
- Avoid publishing precise locations of sensitive habitats or vulnerable wildlife.

## Verification
Run `npx vitest run src/features/public-lake-restoration-encroachment-complaint-guide/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
