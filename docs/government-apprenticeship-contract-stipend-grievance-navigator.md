# Government Apprenticeship Contract and Stipend Grievance Navigator (`#7300`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/government-apprenticeship-contract-stipend-grievance-navigator`
  - Route registry file: [`src/learn/routes/government-apprenticeship-contract-stipend-grievance-navigator.js`](../src/learn/routes/government-apprenticeship-contract-stipend-grievance-navigator.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or existing apprenticeship features).
- **Feature directory:** [`src/features/governmentApprenticeshipGrievanceNavigator/`](../src/features/governmentApprenticeshipGrievanceNavigator/)
  - `schema.js` — Strict validators for calendar-valid ISO dates, allowlisted HTTPS official authority URLs, stipend reference inputs, follow-up logs, gap reports, and local-admin overrides.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds apprenticeship-specific redaction (Aadhaar/VID, PAN, mobile, email, IFSC, bank account, UPI, OTP/PIN/password, NAPS/NATS/DBT/UTR/CPGRAMS/RTI/PRN references, labeled names/DOB), disallowed upload/credential key stripping, HTTPS URL sanitization, and OWASP CWE-1236 formula-safe CSV escaping.
  - `catalog.js` — Five lifecycle tracks (`registration`, `contract_verification`, `stipend_discrepancy`, `training_provider_complaint`, `completion_certification`) with explicit **Portal Process** vs **Employer / Training Provider Obligation** separation, four statutory status categories, nine State/UT profiles (`MH`, `TN`, `KA`, `UP` verified; `DL`, `WB`, `GJ`, `RJ` partially mapped/`missing`; `OTHER` `unavailable` fallback), Rule 11 & G.S.R. 610(E) stipend bands, official source registry with transparent edge cases, evidence checklist, helplines (`112`, `1098`, `15100`, `1930`), and plain-language glossary.
  - `engine.js` — Pure, deterministic freshness evaluation (`>90d` aging, `>180d` stale, expiry detection), local-admin override merging, KPI computation, four-tier jurisdiction-aware routing, safety/minor/retaliation/scam escalation branching, stipend reference comparison, redacted escalation brief builder, gap report validation, and formula-safe audit CSV generation.
  - `storage.js` — Consent-gated `localStorage` persistence (nothing written unless explicit consent is enabled), pre-save redaction, one-click wipe, and SSR/restricted-storage in-memory fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and non-color-only status badge descriptors (`symbol + text`).
  - `CitizenPanels.jsx` — Portal vs Employer comparison, Stipend Check, Evidence Checklist & Redacted Brief Builder, Escalation Ladder & Local Follow-Up Diary, filterable Official Sources Directory, Gap Report Form, and Glossary.
  - `AdminPanel.jsx` — Local browser-simulation Administrator Maintenance Console for freshness KPIs, validated source overrides, citizen gap-report review queue, maintenance audit log, CWE-1236 CSV preview, and single-override revert / reset-all controls.
  - `GovernmentApprenticeshipGrievanceNavigator.jsx` — Main accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with skip link, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live` announcements, offline indicator, and UI state previews (`loading`, `empty`, `error`, `ready`).
  - `workspace.css` — Mobile-first responsive styles with `:focus-visible`, `>=44px` touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Relationship to Existing Modules
Leaves existing apprenticeship modules untouched (`src/features/apprenticeshipNavigator/`, `src/features/apprenticeshipStipendContractGrievance/`, `src/features/4904-apprenticeship-compliance-explorer/`, `src/features/5558-polytechnic-apprenticeship-noc/`, etc.).

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with MSDE, DGT, MoE, BOAT/BOPT, any State Apprenticeship Directorate, or any employer. Nothing entered here is transmitted to a server, no grievances are filed automatically, and no outcome is guaranteed.
2. **No live integration or invented values:** Contract approval, attendance locks, DBT transfers, exam dates, and NAC/CoP certificate status cannot be checked live here. Unindexed state grievance URLs and SLA turnaround days are explicitly marked `missing` or `unavailable` — never guessed.
3. **Statutory status boundary:** Not every workplace trainee, intern, or probationer is legally an apprentice. Section 18 trainee status applies only to engagements with registered contracts (e.g., NAPS or NATS 2.0); unregistered worker wage disputes route to the Labour Commissioner / SAMADHAN.
4. **Transparent degraded-data records:**
   - `src_gsr_610e` (`conflicting`) — Highlights divergence between older 2019 stipend floors (₹5,000–₹9,000) and G.S.R. 610(E) (₹6,800–₹12,300 effective 11 Sep 2025).
   - `src_legacy_2019_stipend` (`lastVerifiedDate: '2026-04-10'`) — Auto-promoted to `stale` (`>180 days` relative to `2026-12-29`).
   - `src_missing_state_sla` (`missing`, `sourceUrl: null`) — Transparently marks unindexed state direct grievance URLs and SLA turnaround days.
   - `src_expired_transition_window` (`expiresOn: '2026-06-30'`, `illustrative_edge_case`) — Demonstrates expiry disclosure without inventing an extension.
   - `src_live_status_unavailable` (`unavailable`, `sourceUrl: null`) — Explicitly discloses absence of live portal/DBT integration.
5. **Privacy & data minimization:** Warns users against entering Aadhaar, PAN, mobile, email, bank account, IFSC, UPI, contract/PRN IDs, OTPs, or passwords. Storage is strictly opt-in and redacted before saving.
6. **Local admin simulation:** Admin overrides and gap-report review actions run strictly in the browser; they do not alter live government portals or repository files.

## Source Update & Maintenance Procedure
1. Review official HTTPS URLs, stipend circulars, and state directorate desks every **90–180 days**.
2. Verify against the live official HTTPS portal before updating `lastVerifiedDate`, `expiresOn`, `freshnessState`, and `NAVIGATOR_META.ruleVersion` in `catalog.js`.
3. Never delete caveats silently or guess missing URLs/SLAs; record them with `missing`, `conflicting`, `stale`, `expired`, or `unavailable` status and a plain-language disclosure.
4. Use **9. Admin Console** to preview updates, review queued local gap reports, and generate an OWASP CWE-1236 formula-safe audit CSV before submitting a verified pull request to `catalog.js`.

## Verification Commands
```bash
npx vitest run src/features/governmentApprenticeshipGrievanceNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/governmentApprenticeshipGrievanceNavigator src/learn/routes/government-apprenticeship-contract-stipend-grievance-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/governmentApprenticeshipGrievanceNavigator src/learn/routes/government-apprenticeship-contract-stipend-grievance-navigator.js
npm run contracts:check
npm run build
```
