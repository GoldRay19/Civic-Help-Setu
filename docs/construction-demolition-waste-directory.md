# Construction-and-Demolition Waste Collection Booking Guide (#3193)

## Included
- C&D material categories and facility search.
- Community-submitted facility leads clearly distinguished from verified authority listings.
- Facility open / closed / unknown status with source freshness.
- Notified fee records requiring amount, unit, currency, effective date and official source.
- Material-specific collection preparation checklist.
- Private booking / collection receipt log.
- Local draft for reporting illegal disposal through the responsible municipal authority.

## Data integrity
No live municipal facility or fee registry is connected. The workspace starts empty. Community leads are not presented as authorized facilities. Fee and operating-status claims require an official source and effective date. Stale or incomplete information is labelled accordingly.

## Safety
Keep construction debris separate from household waste. Confirm the local authority's handling route for hazardous or suspect materials. Do not dump debris in roads, drains, vacant land or waterbody edges. The tool does not submit an official complaint.

## Navigation
Learn route: `/learn/construction-demolition-waste-directory`.

## Test
`npx vitest run src/features/nsoc26-3193-cd-waste-directory/cdWasteDirectoryService.test.js`
