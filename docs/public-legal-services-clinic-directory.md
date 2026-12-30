# [NSOC26][level3][feature] Public legal services clinic schedule and appointment directory

## Purpose
Help residents discover official legal services authorities, legal aid clinics, outreach camps and appointment channels with clear schedule freshness information.

## Route
Available through the existing Learn navigation at `/learn/public-legal-services-clinic-directory`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no authority records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter case facts, names of opposing parties, case numbers or privileged legal documents.
- Do not publish personal contact details of legal aid applicants or clinic staff.
- This directory is informational and does not create an advocate-client relationship or provide legal advice.

## Verification
Run `npx vitest run src/features/public-legal-services-clinic-directory/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
