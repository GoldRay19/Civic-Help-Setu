# [NSOC26][level3][feature] Public ferry service safety and accessibility information directory

## Purpose
Organise verified public ferry route information, official service notices, accessibility facilities, fare references and safety complaint channels.

## Route
Available through the existing Learn navigation at `/learn/public-ferry-safety-accessibility-directory`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public asset, authority, route, schedule, programme or outcome data is fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not collect passenger identity details, ticket numbers or payment credentials in public records.
- Do not infer live sailing status, weather safety or emergency response availability.
- Use current official operator notices for service changes and safety information.

## Verification
Run `npx vitest run src/features/public-ferry-safety-accessibility-directory/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
