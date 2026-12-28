# Public Drinking-Water Tanker Dispatch Board (#3201)

## Scope
The board provides ward-level schedule search, dispatch-state labels, delivery evidence display, resident missed-trip reporting and emergency-service guidance.

## Data integrity
- Demonstration trips are fictional; they are not municipal routes.
- Planned windows are not arrival estimates.
- Delivery quantity is shown only when a dispatch record contains an ID, timestamp, source URL, quantity and unit.
- Resident reports remain pending review and do not modify the official schedule.
- No live municipal feed or verified emergency contact is connected.

## Privacy
Reports collect only a trip reference, category, coarse locality, observation time and short optional note. The UI does not request phone numbers or exact household addresses. Validation rejects common phone-number and house-address patterns.

## Navigation
Learn route: `/learn/public-water-tanker-dispatch-board`.

## Tests
`npx vitest run src/features/nsoc26-3201-water-tanker-board/waterTankerDispatchService.test.js`
