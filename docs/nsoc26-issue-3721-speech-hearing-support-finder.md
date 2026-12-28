# Speech, hearing and communication support facility finder

Implements issue #3721 as a standalone routed Civic Help Setu workspace.

## Workflow
- Search and filter feature-specific guidance topics.
- Open the primary authority website and verify the current notification, guideline or provider register.
- Save topics to a browser-local checklist, export it or clear it.
- Prepare a correction note for maintainers without transmitting personal data or claiming an authority received it.

## Provenance and safety
All starter entries are explicitly **unverified**. No eligibility thresholds, benefit amounts, deadlines, provider listings, contact details or outcomes are invented. Each record includes jurisdiction, issuing authority, official URL, effective/publication date and last-verified fields; dates remain null until a maintainer reviews a primary source. A portal landing page is a discovery starting point, not proof that an individual scheme or centre is active.

The page does not make eligibility decisions, access government databases or provide legal/medical advice. The preparation checklist is browser-local. Do not enter Aadhaar, bank, health or other sensitive identifiers. 

## Maintainer verification
1. Locate the current government order, programme guideline, official centre register or notice.
2. Confirm jurisdiction, target group, eligibility, documents, application route and status.
3. Record publication/effective date, last-verified date, official URL and reviewer note.
4. Mark expired, paused or unavailable entries accurately; never infer availability.
5. Test keyboard operation, mobile layout, screen-reader labels and correction workflow.

## Tests
Run `npm test -- SpeechHearingCommunicationFacilityFinder.test.jsx` and `npm run build`.
