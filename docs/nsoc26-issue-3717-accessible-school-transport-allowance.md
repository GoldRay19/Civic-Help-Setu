# Accessible school transport and escort allowance navigator

Standalone implementation for issue #3717.

## User workflow
Search and filter guidance topics, open the primary authority website, maintain a browser-local preparation checklist, export or clear it, and prepare a correction note for maintainers.

## Data quality and safety
All starter entries are explicitly unverified. No eligibility thresholds, amounts, deadlines, provider listings, contact details or outcomes are invented. Each record carries jurisdiction, authority, official URL, effective/publication date and last-verified fields; dates remain empty until a maintainer reviews a primary source. A landing page is a discovery starting point, not evidence that a particular service is active. Never enter Aadhaar, bank, health or other sensitive identifiers. The page does not determine eligibility or access government databases.

## Maintainer checklist
1. Verify the current government order, programme guideline or centre register.
2. Confirm jurisdiction, target group, criteria, documents, application route and status.
3. Record publication/effective date, last-verified date and exact official URL.
4. Mark expired, paused or unavailable entries accurately.
5. Test keyboard navigation, mobile layout and screen-reader labels.

Run `npm test -- AccessibleSchoolTransportAllowanceNavigator.test.jsx` and `npm run build`.
