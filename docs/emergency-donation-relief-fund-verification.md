# Emergency Donation and Relief Fund Legitimacy Verification Navigator (`#8047`)

## Route & Architecture
- **Auto-discovered route:** `/learn/emergency-donation-relief-fund-verification`
  - Route registry: [`src/learn/routes/emergency-donation-relief-fund-verification.js`](../src/learn/routes/emergency-donation-relief-fund-verification.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared files `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/emergencyDonationVerification/`](../src/features/emergencyDonationVerification/)
  - `catalog.js` — Official government/statutory portal references (`dataKind: 'official_reference'`), illustrative sample records (`dataKind: 'illustrative_demo'`) covering stale, conflicting, incomplete, unavailable, and superseded states, lookalike test domains, forwarded-request red flags, 5-step independent verification guide, suspected-impersonation reporting portals, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds UPI, IFSC, OTP/PIN/CVV/password, bank account/card, and transaction-reference redaction plus `detectCredentialRisk` blocking.
  - `schema.js` — Pure validators for ISO dates, official sources, channel records, and optional local prep notes (blocking payment credentials).
  - `engine.js` — Freshness checks (`>30d` active notices, `>180d` archived policy references), filtering, offline lookalike-link analyser (scheme, credentials, raw IP, punycode/IDN, URL shorteners, domain/brand spoofing, homoglyphs, Levenshtein distance), changed-payment-details comparator, forwarded-request risk summary, and redacted printable sheet builder.
  - `storage.js` — Offline-first `localStorage` draft helper with in-memory fallback and mandatory pre-save redaction.
  - `EmergencyDonationVerificationNavigator.jsx` — Keyboard-accessible, responsive, low-bandwidth workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Compact light/dark styling with `:focus-visible`, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Official Sources & Ownership
All authoritative links reuse government/statutory portals already documented in Civic Help Setu (`src/features/districtReliefMaterialDonation/catalog.js`). Source ownership stays with each respective government authority or statutory body — Civic Help Setu does not control or vouch for live third-party page content.

| Authority / Portal | Jurisdiction | Source URL | Last Verified |
| --- | --- | --- | --- |
| Prime Minister's National Relief Fund (PMNRF) | National (India) | `https://pmnrf.gov.in` | 2026-12-27 |
| National Disaster Management Authority (NDMA) | National (India) | `https://ndma.gov.in` | 2026-12-27 |
| MHA Disaster Management Division (NDM India) | National (India) | `https://ndmindia.mha.gov.in` | 2026-12-27 |
| National Disaster Response Force (NDRF) | National (India) | `https://ndrf.gov.in` | 2026-12-27 |
| National Cyber Crime Reporting Portal | National (India) | `https://cybercrime.gov.in` | 2026-12-27 |
| CPGRAMS Public Grievance Portal | National (India) | `https://pgportal.gov.in` | 2026-12-27 |
| Indian Red Cross Society (IRCS) | National (Statutory Partner) | `https://www.indianredcross.org` | 2026-12-27 |
| Kerala SDMA (KSDMA) | State (Kerala) | `https://sdma.kerala.gov.in` | 2026-12-27 |
| Odisha SDMA (OSDMA) | State (Odisha) | `https://www.osdma.org` | 2026-12-27 |
| Assam SDMA (ASDMA) | State (Assam) | `https://asdma.gov.in` | 2026-12-27 |
| Archived National Relief Notice Reference (stale example) | National (India) | `https://ndma.gov.in` | 2026-04-10 |

## Privacy & Safety Safeguards
- **No payment credentials collected:** Inputs warn against and block saving OTP, UPI PIN, ATM PIN, CVV, card-like numbers, bank account numbers, and passwords.
- **No donations processed:** Civic Help Setu never collects, holds, routes, or processes donations.
- **No cached account numbers or UPI handles:** Official records direct residents to read live published payment instructions on the official `.gov.in` / statutory portal.
- **No unverified legitimacy labels:** Records without authoritative evidence, stale notices, conflicting notices, unavailable sources, and superseded circulars are explicitly flagged as unverified/outdated.
- **Local-only notes:** Optional prep drafts are redacted before saving in `localStorage` (with in-memory fallback) and never leave the browser.

## Update Process
1. Open the authoritative `.gov.in`, `.nic.in`, or statutory portal directly over HTTPS before updating any `lastVerifiedAt` or `notificationDate`. Do not bulk-bump dates without reviewing each source.
2. When replacing an outdated notice, retain the previous record marked `verificationStatus: 'superseded'` with `supersededById` pointing to the active entry.
3. Never commit raw personal phone numbers, Aadhaar/PAN numbers, unverified bank accounts, UPI IDs, or invented response timelines/hours.
4. Keep `AUTHORITATIVE_DOMAINS` in sync with `OFFICIAL_SOURCES` so the lookalike-link analyser checks current official domains.

## Limitations
- Offline checks cannot confirm live website uptime, TLS certificate validity, server compromises, or real-time payment-detail updates.
- Domain matching (`matches_listed_domain`) is only a positive signal — residents must always verify the specific notice and payment details directly on the official portal.
- No automated backend reporting or submission to `cybercrime.gov.in` or `pgportal.gov.in` is performed.
- No invented contacts, phone numbers, availability hours, or grievance turnaround timelines are included.

## Verification Commands
```bash
npx vitest run src/features/emergencyDonationVerification src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyDonationVerification src/learn/routes/emergency-donation-relief-fund-verification.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyDonationVerification src/learn/routes/emergency-donation-relief-fund-verification.js
```
