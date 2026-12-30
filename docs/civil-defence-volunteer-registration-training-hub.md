# [NSOC26][level3][feature] Civil defence volunteer registration and public training information hub

## Purpose
Help residents find official civil defence volunteer registration information, public training schedules, eligibility guidance and district contact channels.

## Route
Available through the existing Learn navigation at `/learn/civil-defence-volunteer-registration-training-hub`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public asset, authority, route, schedule, programme or outcome data is fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not collect identity documents, medical history, emergency contacts or personal phone numbers.
- Do not publish volunteer rosters, deployment locations or operational instructions.
- Do not pay intermediaries or rely on private advertisements as proof of government enrolment.

## Verification
Run `npx vitest run src/features/civil-defence-volunteer-registration-training-hub/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
