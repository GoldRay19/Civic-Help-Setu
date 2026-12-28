# Sahyogi caregiver training and support directory

Implements GitHub issue #3727 as a standalone, routed Civic Help Setu workspace.

## User workflow
- Search the feature-specific guidance topics and filter the available records.
- Open the primary authority website and check the current notification or provider register.
- Add topics to a browser-local preparation checklist, export it, or clear it.
- Prepare a correction note for maintainers without submitting personal data or claiming an authority received it.

## Provenance and safety
All starter records are deliberately marked **unverified**. They contain no invented eligibility thresholds, benefit amounts, deadlines, contact details, provider listings or outcomes. Each record has structured jurisdiction, authority, official source URL, effective/publication date and last-verified fields; dates remain null until maintainers verify a primary source. A landing page is a discovery source, not proof that an individual scheme or centre is active.

The page does not make eligibility decisions, access government databases or provide legal/medical advice. The preparation checklist is user-controlled and browser-local. Do not enter Aadhaar, bank, health or other sensitive identifiers. For the pension tracker, maintainers should keep any future reference-number feature ephemeral and user-exportable.

## Verification work required before promoting records
1. Locate the current scheme guideline, government order, official centre register or portal notice.
2. Confirm jurisdiction, target group, eligibility, documents, application route and current status.
3. Record publication/effective date, last-verified date, official URL and a reviewer note.
4. Mark expired, paused or unavailable entries accurately; do not infer availability.
5. Test keyboard operation, mobile layout, screen-reader labels and the correction workflow.

## Testing
Run `npm test -- SahyogiCaregiverSupportDirectory.test.jsx` and `npm run build`.
