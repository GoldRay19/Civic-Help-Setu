# Government Service Centre Transaction Receipt & Failed Application Recovery (#6134)

## Overview
This feature extends Civic Help Setu's existing receipt area (`/submission-receipts` and `/fee-receipt-directory`) with a distinct capability for residents dealing with failed, timed-out, pending, or payment-debited-without-receipt attempts at government service centres.

Civic Help Setu is an independent civic-information platform. This workspace does **not** submit applications, query live government servers, verify eligibility or fees, make refund/approval decisions, or guarantee outcomes.

## Discoverable Routes & Navigation
- Primary route: `/service-centre-receipt-recovery`
- Alias route: `/failed-application-recovery`
- Cross-link added to `src/pages/SubmissionReceiptsWorkspace.jsx` (`/submission-receipts`, `/receipts`)
- Discoverable entry added to `src/components/Navbar.jsx` near existing receipt links
- Route title/description metadata registered in `src/components/RouteMetadata.jsx`

## Module Structure (`src/features/serviceCentreReceiptRecovery/`)
- `catalog.js`: Jurisdiction-separated recovery rule records (`national`, `state`, `district`, `municipal`, `agency`), required-vs-optional evidence checklist, plain-language guided steps, and multilingual-ready glossary keys (`i18nKey`).
- `privacy.js`: Reuses `src/utils/safeContent.js` and `src/utils/dataMinimization.js` to block/redact passwords, OTPs, PINs, CVVs, card/account numbers, IFSC codes, UPI IDs, Aadhaar/PAN/Voter ID/passport numbers, emails, and phone numbers, and to mask transaction references by default.
- `engine.js`: Pure domain logic for record validation, freshness/expiry evaluation (reusing `parseUtcDateOnly` from `src/services/contentFreshnessBadgeService.js`), jurisdiction boundaries/mismatch warnings, duplicate detection, self-reported failed-vs-pending classification, checklist progress, separated evidence chronology, role/jurisdiction-gated review actions (`flagRuleForReview`, `addReviewerNote`, `appendRuleAmendment`), and redacted printable summaries.
- `storage.js`: Browser `localStorage` persistence with automatic redaction and in-memory fallback when storage is unavailable or blocked.
- `workspace.css`: Scoped `.scrr-*` responsive styles using repository CSS custom properties, high-contrast `:focus-visible` indicators, and `@media print` rules.
- `ServiceCentreReceiptRecoveryWorkspace.jsx`: Accessible React workspace with keyboard-navigable tabs, offline/loading/error/retry/empty states, safe print preview using `fillTextPrintWindow`, and strict visual separation of user-entered notes from official source references.

## Recorded Official Sources
Every URL in `catalog.js` is an existing official `.gov.in` / `.nic.in` destination recorded elsewhere in this repository:
- National — CPGRAMS: `https://pgportal.gov.in/` (verified)
- National — Digital India: `https://www.digitalindia.gov.in/` (flagged `unavailable` due to recorded automated fetch refusal)
- State — Maharashtra Aaple Sarkar: `https://aaplesarkar.mahaonline.gov.in/` (verified)
- State — Rajasthan e-Mitra: `https://emitra.rajasthan.gov.in` (flagged `stale`)
- State — Telangana MeeSeva: `https://ts.meeseva.telangana.gov.in` (flagged `incomplete` — missing effective date)
- State — West Bengal BSK: `https://bsk.wb.gov.in` (flagged `superseded`)
- District — Example Delhi e-District / DeGS: `https://edistrict.delhigovt.nic.in` (flagged `conflicting`)
- Municipal — MCD: `https://mcdonline.nic.in` (verified)
- Municipal — BMC/MCGM: `https://portal.mcgm.gov.in/complaints` (verified)
- Agency — UIDAI myAadhaar: `https://myaadhaar.uidai.gov.in/file-complaint` (verified)
- Agency — India Post: `https://www.indiapost.gov.in/` (flagged `stale`)

## Freshness & Maintenance Policy
- Default review window: `90` days (`DEFAULT_SOURCE_MAX_AGE_DAYS`).
- Records missing publication date, effective date, last-verified timestamp, or a safe `http(s)` URL are automatically flagged `incomplete`.
- Past-window records are automatically flagged `stale` and display age in days.
- Prior versions remain in `amendmentHistory` when a new amendment is recorded (previous `verified` entries transition to `superseded`).
- Public rule mutations require an authorized role (`reviewer`, `maintainer`, `officer`, `admin`) and matching jurisdiction scope (except `admin`).

## Data Minimization & Out of Scope
- No real personal data, live case statuses, or credentials exist in fixtures, tests, or logs.
- User-entered drafts are always tagged `User-entered update (unofficial)` and stored only locally in the user's browser.
- Out of scope: official application submission, live status polling, legal/eligibility rulings, refund guarantees, or storing private government records on a server.

## Tests & Verification
```bash
npx vitest run src/features/serviceCentreReceiptRecovery/ src/pages/SubmissionReceiptsWorkspace.test.jsx
```
No new external dependencies were introduced.
