# [NSOC26][level3][feature] Unorganised worker identity and welfare record correction guide

## Purpose
Help workers understand how to correct mismatched identity, bank, occupation or contact details in official welfare registrations and identify the authority that owns each record.

## Route
Available through the existing Learn navigation at `/learn/unorganised-worker-welfare-record-correction`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no official records, service availability, eligibility or outcomes are fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Never enter Aadhaar, PAN, bank account numbers, IFSC plus account details, passwords, OTPs or document scans.
- Do not share personal worker identifiers with unofficial agents or public groups.
- This guide does not change an official record or guarantee correction or benefit continuity.

## Verification
Run `npx vitest run src/features/unorganised-worker-welfare-record-correction/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
