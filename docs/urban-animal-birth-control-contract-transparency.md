# [NSOC26][level3][feature] Urban animal birth control programme contract transparency explorer

## Purpose
Organise publicly disclosed municipal animal birth control programme contracts, service areas, monitoring reports and grievance channels while separating contract claims from verified outcomes.

## Route
Available through the existing Learn navigation at `/learn/urban-animal-birth-control-contract-transparency`. This route uses the repository's auto-discovered learning route modules and does not modify shared navigation or application-shell files.

## Data integrity
- The source register starts empty; no authority records, facility details, dates or outcomes are fabricated.
- Entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official State/UT and local sources.

## Privacy and safety
- Do not publish precise animal aggregation or capture locations that could expose animals or field teams to harm.
- Do not collect residents' phone numbers, addresses or identity details in public notes.
- Separate programme contract commitments from independently verified service outcomes.

## Verification
Run `npx vitest run src/features/urban-animal-birth-control-contract-transparency/model.test.js` and `npm run build`. Manually check keyboard navigation, narrow mobile layouts and reduced-motion preferences.
