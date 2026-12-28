# Public EV Charging Station Reliability and Accessibility Directory (#1102)

## Feature scope
The directory filters locations by locality/operator, connector, power band and accessibility attributes. It accepts timestamped community condition reports and correction/possible-duplicate suggestions.

## Reliability boundaries
- Demonstration locations are fictional and are not navigation destinations.
- No live operator feed is connected; availability remains unknown.
- Community reports are pending review and never override operator status.
- Unpublished connector, power, payment, accessibility and hours data must remain unknown.
- Route and timetable accuracy are outside this feature.

## Navigation
Open **Explore → Public EV Charging Reliability Directory**, or visit `/learn/public-ev-charging-directory`.

## Tests
Run `npx vitest run src/features/nsoc26-1102-ev-charging-directory/evChargingDirectoryService.test.js`.
