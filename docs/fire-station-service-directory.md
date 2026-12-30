# [NSOC26][level3][feature] Fire station coverage and public fire safety service directory

## Purpose
Create a source-led directory workflow for public fire station details, fire safety education, inspection requests and official contact information.

## Route
Available through the existing Learn navigation at `/learn/fire-station-service-directory`. The route is registered through the repository's auto-discovered learning route modules; no shared application shell or navigation file is changed.

## Data integrity
- The workspace starts with an empty source register; no authority records, facility details, fees, dates or outcomes are fabricated.
- Source entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- A source is not treated as verified merely because a URL was entered. Review status is based only on the date recorded by the user.
- Jurisdiction and competent authority must be confirmed from current official State/UT and local sources.

## Privacy and safety
- Do not publish internal staffing, shift schedules, access controls or operational vulnerabilities.
- Do not infer station readiness, equipment status or response times from a directory entry.
- Emergency contacts must be taken from current official sources; this directory is not an emergency dispatch service.

## Verification
Run `npx vitest run src/features/fire-station-service-directory/model.test.js` and `npm run build`. Manual checks should include keyboard navigation, narrow mobile layouts, readable focus states and reduced-motion preferences.
