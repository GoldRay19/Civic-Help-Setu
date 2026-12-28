# Public Toilet Functional-Amenity Inspection and Maintenance Disclosure Cards (#3138)

## Included
- Structured amenity checklist for water, handwashing, soap, lighting, accessible cubicles, step-free entry, grab rails, menstrual hygiene bins, baby changing, cleaning and signage.
- Opening schedule and responsible local-body contact route.
- Evidence classes separated into official, operator-confirmed and community-reported.
- Source-dependent freshness expiry: community reports expire sooner than operator and official records.
- Contradictory active amenity reports are flagged for review.
- Anonymous maintenance issue reports with no public reporter identity.
- English / Hindi interface labels and responsive accessible cards.

## Data integrity
No live local-body toilet dataset is preloaded. Community-entered facility records remain pending review. Missing amenities are unknown, not assumed absent or available.

## Privacy
Reporter identity is not collected or displayed publicly. Maintenance notes reject personal contact and identity details.

## Navigation
Learn route: `/learn/public-toilet-amenity-disclosure-cards`.

## Test
`npx vitest run src/features/nsoc26-3138-public-toilets/publicToiletDisclosureService.test.js`
