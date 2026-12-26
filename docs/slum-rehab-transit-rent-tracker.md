# Slum Rehabilitation Transit Rent Payment & Notice Tracker (#6132)

## Purpose & Non-Duplication

This feature extends Civic Help Setu's existing static reference guide
([urban-slum-rehabilitation-allotment-transit-rent-reference.js](../src/data/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference.js),
served at `/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference`) with an
interactive, privacy-preserving workspace at:

- **Route:** `/learn/slum-rehab-transit-rent-tracker`
- **Discovery:** Auto-registered via [slum-rehab-transit-rent-tracker.js](../src/learn/routes/slum-rehab-transit-rent-tracker.js) inside `/learn` (`LearnRoutes.jsx`) — zero edits required to `App.jsx`, `Navbar.jsx`, `Services.jsx`, or shared locale files.

Civic Help Setu is an independent civic-information platform. This tool **never** impersonates a
government authority, submits applications, determines eligibility or legal rights, or fabricates
live payment statuses.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/learn/routes/slum-rehab-transit-rent-tracker.js` | Zero-conflict dynamic route registration in `/learn`. |
| `src/features/slumRehabTransitRent/catalog.js` | Separated jurisdiction layers (`national`, `state`, `district`, `municipal`, `agency`), guided journey steps, required-vs-optional evidence checklist, glossary, grievance ownership matrix, multilingual-ready UI messages (`en`, `hi`, `mr`), and synthetic sample records. |
| `src/features/slumRehabTransitRent/privacy.js` | PII/credential scanning & redaction (Aadhaar, PAN, Voter ID, passport, bank accounts, IFSC, UPI, phone, email, OTP/passwords), masked unit/notice references, strict HTTPS `.gov.in` / `.nic.in` official URL validation, and safe log sanitization. |
| `src/features/slumRehabTransitRent/storage.js` | Offline-first `localStorage` draft persistence with schema-version check, corrupted-draft recovery, and SSR/private-mode in-memory fallback. |
| `src/features/slumRehabTransitRent/trackerEngine.js` | Normalization, validation, freshness/expiry evaluator (`>90 days` stale threshold), duplicate detection, jurisdiction-boundary guard, local role permission guard (`resident` vs `reviewer`), source amendment history preservation, append-only audit log writer, transit-rent ledger summarizer, and redacted text/JSON export builders. |
| `src/features/slumRehabTransitRent/SlumRehabTransitRentTracker.jsx` | Responsive, accessible, low-bandwidth React workspace with keyboard-navigable tabs, ARIA live announcements, offline/loading/empty/error/retry states, print view, and downloads. |
| `src/features/slumRehabTransitRent/workspace.css` | Theme-variable-based responsive CSS with focus rings and `@media print` rules. |

## Official Source Provenance & Freshness Policy

All authority-specific links in `catalog.js` are limited to HTTPS `.gov.in` / `.nic.in` portals:

- **National:** `https://mohua.gov.in/`, `https://pmay-urban.gov.in/`, `https://pgportal.gov.in/`
- **State / MIS:** `https://www.mhada.gov.in/`, `https://pmaymis.gov.in/`
- **Agency-specific:** `https://sra.gov.in/`

### Verification & Maintenance Checklist

1. Confirm each URL resolves over HTTPS with no broken redirect or unauthorized intermediary.
2. Update `lastVerifiedAt` only after human verification against the live official publication.
3. Preserve superseded circulars in `amendmentHistory` instead of deleting earlier versions.
4. Keep `national`, `state`, `district`, `municipal`, and `agency` records strictly separated.
5. Never place real resident names, phone numbers, Aadhaar/PAN/Voter IDs, bank details, or credentials in fixtures, logs, or screenshots.

## Data Separation Guarantees

- `official_published` — Published government/authority sources with recorded URL, publication/effective dates, and freshness check.
- `general_guidance` — Plain-language civic orientation (not a legal determination).
- `user_entered` — Resident-logged notes and transit-rent entries; **always** labelled *User-entered (not official status)* and rejected if attempting to mark as `verified`.

## Local Verification Commands

```bash
npx vitest run src/features/slumRehabTransitRent/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/slumRehabTransitRent/ src/learn/routes/slum-rehab-transit-rent-tracker.js
```

## Known Limitations

- Role switching (`resident` vs `reviewer`) is a **client-side simulation** for demonstrating audit/permission ergonomics; it does not provide server-side authentication.
- Sample notices and transit-rent entries are strictly synthetic illustrations and do not fetch live authority status.
- Hindi (`hi`) and Marathi (`mr`) UI bundles currently cover core shell strings and fall back cleanly to English for detailed table content pending community-verified translation.
