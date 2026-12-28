# Disability pension payment tracker and grievance assistant

Standalone routed feature for issue #3712. Starter records are unverified; no amounts, eligibility thresholds, deadlines, provider listings or contact details are invented. Every record carries jurisdiction, authority, official URL, effective/publication date and last-verified fields; dates remain blank until a maintainer checks a primary source. The page does not determine eligibility or connect to government databases. The checklist is local to the browser. Never enter Aadhaar, bank, health or other sensitive identifiers.

Maintainers must verify current official rules and record the exact source URL and verification date before marking entries active. Run `npm test -- DisabilityPensionPaymentTracker.test.jsx` and `npm run build`.
