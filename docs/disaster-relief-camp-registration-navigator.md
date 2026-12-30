# Disaster Relief Camp Registration and Entitlement Status Navigator (`#8039`)

## Overview & Route Integration
- **Auto-discovered route:** `/learn/disaster-relief-camp-registration-navigator`
- **Route registry file:** [`src/learn/routes/disaster-relief-camp-registration-navigator.js`](../src/learn/routes/disaster-relief-camp-registration-navigator.js)
- Automatically discovered by `src/learn/LearnRoutes.jsx` and listed on the `/learn` index without editing shared files (`App.jsx`, `Navbar.jsx`, locale files).
- **Feature module:** [`src/features/disasterReliefCampNavigator/`](../src/features/disasterReliefCampNavigator/)
  - `catalog.js` — Sourced jurisdictions, pathways (`camp_registration`, `temporary_assistance`, `compensation`, `rehabilitation`), official HTTPS `.gov.in` / `.nic.in` sources, changed-rule notices, overlapping scheme matrix, confirmed vs. unconfirmed document rules, application stages, correction categories, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; blocks upload fields and redacts Aadhaar, PAN, EPIC, passport, ration/claim/camp IDs, bank/IFSC/UPI, OTP/PIN, phone/email, and GPS coordinates.
  - `schema.js` — Validates ISO `YYYY-MM-DD` dates, clean HTTPS `.gov.in` / `.nic.in` URLs (rejecting HTTP, non-official hosts, embedded credentials, query/fragment tokens), source records, and correction drafts.
  - `engine.js` — Evaluates 180-day staleness, detects changed/superseded/conflicting rules, detects overlapping schemes, separates confirmed-only documents from unconfirmed items, filters sources, creates redacted local summaries, and builds unsent redacted correction drafts.
  - `storage.js` — Consent-gated `localStorage` draft persistence (`chs_disaster_relief_camp_navigator_v1`) with automatic pre-save redaction, one-click clear, and memory fallback.
  - `NavigatorPanels.jsx` & `DisasterReliefCampNavigator.jsx` — Responsive, keyboard-accessible UI reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Low-bandwidth pure CSS with non-color-only status badges, `:focus-visible`, ≥44px touch targets, `prefers-reduced-motion`, and print styles.

## Source Ownership & Update Process
- **Catalog owner:** Civic Help Setu Disaster Relief Documentation Maintainers (external portals remain owned by their respective Government of India / State / District authorities listed in each source record).
- **Update steps:**
  1. Edit the affected source, jurisdiction, rule-change notice, or document rule in `src/features/disasterReliefCampNavigator/catalog.js`.
  2. Verify the target URL uses HTTPS on `.gov.in` or `.nic.in` with no query string or fragment.
  3. Update `ruleVersion`, `lastVerifiedAt` (`YYYY-MM-DD`), and `freshnessState` (`verified`, `stale`, `superseded`, `conflict`, or `unavailable`).
  4. Re-run the test suite, ESLint, security lint, and production build listed below.

## Limitations & Safeguards
- **No entitlement determination:** This navigator never decides eligibility, payout amounts, approval outcomes, or camp admission rights.
- **No live backend feed:** There is no live integration with relief camp registers, occupancy boards, application status databases, or PFMS/DBT payout trackers.
- **Confirmed documents only:** Items not confirmed in the cited official rule are explicitly placed under *Not universally confirmed — verify with administering office*.
- **No invented contacts or timelines:** Processing timelines, local phone numbers, rupee amounts, and camp availability are intentionally omitted (only national emergency number `112` is referenced for immediate danger).
- **Privacy minimization:** No file uploads or document copies are accepted; optional local reminders require explicit consent before browser storage and redact sensitive patterns automatically.

## Verification Commands
```bash
npx vitest run src/features/disasterReliefCampNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/disasterReliefCampNavigator src/learn/routes/disaster-relief-camp-registration-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disasterReliefCampNavigator src/learn/routes/disaster-relief-camp-registration-navigator.js
npm run build
```
