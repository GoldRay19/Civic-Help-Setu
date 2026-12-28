# Polling-Station Facility Readiness and Accessibility Checklist (#3184)

## Included
- Links to the Election Commission of India voter services portal and ECI website.
- Community-entered station facility notes with authority, source URL and last-verified date.
- Facility states for present, absent and unknown.
- Freshness warnings for station records older than 30 days.
- Non-identifying accessibility observations marked pending review.
- Printable offline checklist.

## Privacy boundary
The feature does not perform an individual voter lookup and does not collect voter ID / EPIC numbers or personal polling assignments. Users should complete any individual lookup directly on the official ECI portal. Observation validation rejects voter-ID references, long identification numbers and household address patterns.

## Data integrity
No polling station facility dataset is preloaded. Community notes are not official station assignments or election authority confirmations. Station boundaries and facilities can change; confirm with the District Election Officer / Returning Officer.

## Navigation
Learn route: `/learn/polling-station-readiness-checklist`.

## Test
`npx vitest run src/features/nsoc26-3184-polling-readiness/pollingReadinessService.test.js`
