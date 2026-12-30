# [NSOC26][level3][feature] Public cremation emissions compliance and complaint information guide

## Purpose
Explain how to find publicly disclosed environmental permissions, emissions information and inspection records for cremation facilities, and how to route factual complaints.

## Route
Available through the existing Learn navigation at `/learn/cremation-emissions-compliance-guide`. The route is registered through the repository's auto-discovered learning route modules; no shared application shell or navigation file is changed.

## Data integrity
- The workspace starts with an empty source register; no authority records, facility details, fees, dates or outcomes are fabricated.
- Source entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- A source is not treated as verified merely because a URL was entered. Review status is based only on the date recorded by the user.
- Jurisdiction and competent authority must be confirmed from current official State/UT and local sources.

## Privacy and safety
- Do not collect names of bereaved families, visitors, or details about ceremonies.
- Do not publish precise personal location data or unverified allegations against operators.
- Use official regulator findings when describing compliance status; a user report is not a regulatory determination.

## Verification
Run `npx vitest run src/features/cremation-emissions-compliance-guide/model.test.js` and `npm run build`. Manual checks should include keyboard navigation, narrow mobile layouts, readable focus states and reduced-motion preferences.
