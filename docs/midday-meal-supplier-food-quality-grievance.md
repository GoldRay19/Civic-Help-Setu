# [NSOC26][level3][feature] Midday meal supplier grievance and food quality escalation workflow

## Purpose
Help parents and community monitors prepare reports about meal quality, supply interruption, hygiene concerns or exclusion from school meal services and route them to the appropriate authority.

## Route
Available through the existing Learn navigation at `/learn/midday-meal-supplier-food-quality-grievance`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public records, service availability, fees, schedules, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Never enter children's names, photographs, class details, health information or family identifiers.
- Do not publish unverified accusations about a supplier or school staff member.
- Do not state escalation deadlines unless the relevant authority publishes them for the applicable process.

## Verification
Run `npx vitest run src/features/midday-meal-supplier-food-quality-grievance/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
