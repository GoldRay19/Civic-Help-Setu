# [NSOC26][level3][feature] Public building elevator inspection and safety complaint navigator

## Purpose
Help users identify the authority responsible for elevator registration, inspection and maintenance complaints in public buildings, and prepare a factual safety report.

## Route
Available through the existing Learn navigation at `/learn/public-building-elevator-safety`. The route is registered through the repository's auto-discovered learning route modules; no shared application shell or navigation file is changed.

## Data integrity
- The workspace starts with an empty source register; no authority records, facility details, fees, dates or outcomes are fabricated.
- Source entries remain in component state for the current page session. No backend submission or live government lookup is performed.
- A source is not treated as verified merely because a URL was entered. Review status is based only on the date recorded by the user.
- Jurisdiction and competent authority must be confirmed from current official State/UT and local sources.

## Privacy and safety
- Do not collect passenger names, phone numbers, health information or identity documents.
- Do not publish access codes, maintenance keys, technical bypass instructions or security-sensitive equipment details.
- If a person is trapped or faces immediate danger, use the facility's emergency instructions and locally published emergency service.

## Verification
Run `npx vitest run src/features/public-building-elevator-safety/model.test.js` and `npm run build`. Manual checks should include keyboard navigation, narrow mobile layouts, readable focus states and reduced-motion preferences.
