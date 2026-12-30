# [NSOC26][level3][feature] Railway station passenger facility defect reporting navigator

## Purpose
Help passengers prepare reports about station lifts, escalators, toilets, drinking water, signage and other public facilities through the appropriate official railway channel.

## Route
Available through the existing Learn navigation at `/learn/railway-station-passenger-facility-defect-navigator`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no authority records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter PNR, ticket number, passenger name, phone number or identity information.
- Avoid photographs showing identifiable passengers or security-sensitive station operations.
- Use current official railway instructions for urgent hazards; this navigator does not provide emergency response.

## Verification
Run `npx vitest run src/features/railway-station-passenger-facility-defect-navigator/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
