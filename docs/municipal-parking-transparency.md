# Municipal Parking Contract and Fee Transparency Explorer

## Purpose
A browser-side preparation workspace for organising publicly disclosed municipal parking contract information, comparing like-for-like fee amounts and drafting a neutral request for clarification.

## Route
The feature is registered through the auto-discovered learning route at `/learn/municipal-parking-transparency`. It does not modify shared navigation or application shell files.

## Data handling
- Contract records entered in the form remain in component state for the current page session.
- No backend submission, remote lookup, payment processing or government integration is performed.
- The explorer intentionally starts with an empty register; it does not invent municipalities, operators, contract references or official fee amounts.
- Source URLs must use HTTPS and may not contain URL credentials.
- Users should not enter Aadhaar, PAN, bank, card, account, phone or other personal information.
- The generated request is a local draft. The sender must review it and choose the official channel.

## Status rules
Contract status is derived from entered dates: expired, ending within 90 days, current dates entered, undated or unverified. These are record-management labels, not legal conclusions about contract validity. Source freshness distinguishes verified, aging, stale, unavailable, conflicting and unverified records.

## Fee comparison limitations
Amounts are compared numerically only. Users must first confirm the same vehicle class, time band, location, fee category and effective date. A difference prompts clarification; it does not establish overcharging or illegality. Expired contract references are explicitly not treated as proof of the current authorised fee.

## Verification
Run:
- `npx vitest run src/features/municipal-parking-transparency/model.test.js`
- `npm run build`

Manual checks should cover narrow mobile layouts, keyboard-only navigation, screen-reader announcements and dark/light themes.
