# E-Waste Producer Take-Back, Collection-Centre Authorization and Recycling Receipt Tracker (#3194)

## Feature overview
This feature provides:
- Separate role labels for producer take-back channels, collection centres, refurbishers and recyclers.
- A local candidate workspace with source publisher, HTTPS URL, publication date and last-checked date.
- Authorization evidence states for valid, expired, suspended, pending, stale, incomplete and unknown records.
- Producer-brand alias grouping and possible duplicate facility detection.
- A private handover receipt tracker with date, equipment category, condition, quantity and receipt reference.
- Correction suggestions and JSON workspace import/export.
- High-level data-wiping and battery-handling reminders.

## Registry integration boundary
No live CPCB, SPCB / PCC or producer registry is connected. The workspace starts empty. User-entered facilities remain private community candidates marked pending review. A source URL and dates do not equal independent verification, and the UI says so.

## Privacy
Receipt references and notes are stored locally in the browser and can be included in a private JSON export. The form intentionally does not collect IMEI, device serial numbers, passwords, identity documents, phone numbers or exact home addresses. Keep exports secure.

## Safe handover
Back up data, sign out, unlink accounts, remove removable SIM or memory cards and follow the device manufacturer's model-specific reset or wipe guidance. Do not puncture, crush, open, heat or dismantle batteries. Confirm whether the receiving channel accepts battery-containing devices.

## Navigation
Learn route: `/learn/ewaste-takeback-receipt-tracker`.

## Tests
`npx vitest run src/features/nsoc26-3194-ewaste-takeback/ewasteTakebackDomain.test.js`
