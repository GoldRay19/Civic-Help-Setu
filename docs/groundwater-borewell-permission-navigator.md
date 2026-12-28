# Groundwater Borewell Permission and Community Aquifer Rule Navigator (#3141)

## Included
- Separate domestic, agricultural, industrial and institutional use categories.
- Jurisdiction-specific rule records with authority, publication date, effective period and last-checked date.
- Required, conditional, source-stated exemption, not-required and unknown states.
- Explicit exemption wording requirement and overlapping-source conflict detection.
- Existing borewell registration / renewal checklist.
- Public notice and objection preparation checklist.
- Private existing-well case labels without owner identity or location identifiers.

## Data integrity
No central or State rule database is preloaded. Rules and exemptions remain unknown until a current official source is entered. A source record for one jurisdiction or use category is not generalized to another.

## Safety
The feature does not estimate aquifer yield, sustainable abstraction or groundwater availability and does not encourage new extraction. It supports existing-well compliance and official rule discovery only.

## Navigation
Learn route: `/learn/groundwater-borewell-permission-navigator`.

## Test
`npx vitest run src/features/nsoc26-3141-groundwater/groundwaterPermissionService.test.js`
