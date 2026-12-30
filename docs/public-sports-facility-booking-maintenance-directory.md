# [NSOC26][level3][feature] Public sports facility booking and maintenance complaint directory

## Purpose
Help residents discover public playgrounds, stadiums, swimming pools and sports centres, check official booking and fee information, and prepare maintenance complaints.

## Route
Available through the existing Learn navigation at `/learn/public-sports-facility-booking-maintenance-directory`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no official records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not collect children's names, school details or participant health information.
- Do not display live availability unless connected to an official current booking source.
- Do not publish staff personal contact details or private booking information.

## Verification
Run `npx vitest run src/features/public-sports-facility-booking-maintenance-directory/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
