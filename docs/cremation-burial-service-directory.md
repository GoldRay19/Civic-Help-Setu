# Public Cremation and Burial Ground Service Fee and Facility Rules Directory (#3150)

## Included
- Service categories for cremation, electric / wood-based cremation, burial and related services.
- Source-backed facility records, district filters and operating status.
- Official contact, after-hours contact, accessibility and document guidance fields.
- Notified fee records with currency, unit, effective period and last-checked date.
- English / Hindi interface labels and respectful service-preparation guidance.

## Data integrity
No municipal facility or fee registry is preloaded. User-entered facility records are pending-review candidates, not official confirmation. Fees are only presented as source-entered records when effective dates and source dates are available; stale or out-of-range fees are flagged.

## Privacy and dignity
The feature does not collect names, identity documents, family circumstances or personal case details. Do not publish private contact details. Confirm requirements and availability directly with the responsible local authority.

## Navigation
Learn route: `/learn/cremation-burial-service-directory`.

## Test
`npx vitest run src/features/nsoc26-3150-cremation-directory/cremationDirectoryService.test.js`
