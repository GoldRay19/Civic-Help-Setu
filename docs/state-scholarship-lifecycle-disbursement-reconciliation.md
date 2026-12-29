# Integrated State Scholarship Lifecycle & Disbursement Reconciliation (`#7270`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/state-scholarship-lifecycle-disbursement-reconciliation`
  - Route registry file: [`src/learn/routes/state-scholarship-lifecycle-disbursement-reconciliation.js`](../src/learn/routes/state-scholarship-lifecycle-disbursement-reconciliation.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared core files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/stateScholarshipLifecycleReconciliation/`](../src/features/stateScholarshipLifecycleReconciliation/)
  - `schema.js` — Strict validators for ISO calendar dates, HTTPS-only URLs, source metadata, eligibility inputs, reconciliation inputs, milestone entries, and gap-report drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus scholarship-specific redaction (OTPs, IFSC, UPI, bank accounts, state/NSP/PFMS/UTR IDs, DOB, house numbers), sensitive-data warning detection, HTTPS URL checks, and CSV formula-injection neutralization.
  - `catalog.js` — Dated, sourced references (`OFFICIAL_SOURCES`), 4 detailed state profiles (Maharashtra MahaDBT, Karnataka SSP, Uttar Pradesh Scholarship Portal flagged stale, West Bengal OASIS) plus generic `OTHER` fallback, scheme tracks, reusable document catalog, 6-stage lifecycle guide, 5-step escalation ladder, glossary, and explicit illustrative edge-case records (`unavailable`, `conflicting`, `expired`).
  - `engine.js` — Pure rules engine for source freshness (`>180 days` stale threshold), scheme filtering, transparent eligibility branching, reusable document checklist builder, stage-specific correction-window guidance, disbursement reconciliation, privacy-safe escalation inquiry drafts, contributor gap-report markdown, and sanitized JSON/CSV exports.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save redaction, corrupted-JSON detection, and safe in-memory fallback.
  - `translations.js` — Bilingual (`en` / `hi`) UI labels and notices.
  - `LifecyclePanels.jsx` — Accessible panels for scheme discovery & eligibility, document checklist, lifecycle & correction windows + local milestone log, payment reconciliation + inquiry draft, and official source directory + gap reporting + glossary.
  - `StateScholarshipLifecycleNavigator.jsx` — Responsive, keyboard-navigable workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Independent informational tool:** Civic Help Setu is not affiliated with NSP, PFMS, DBT Bharat, NPCI, RBI, UGC, or any state government department. Nothing entered in this workspace is submitted to any portal.
2. **No live payment-status API:** PFMS and state treasury systems do not provide unauthenticated browser-accessible public status APIs. The tool defaults to `api_unavailable` transparently and instructs citizens to check official portals directly.
3. **No invented fees, caps, or deadlines:** Income ceilings, application fees, citizen-charter SLAs, and current-cycle cutoff dates that change by annual circular are explicitly marked *"Not verified — confirm on current official notice"* instead of estimated.
4. **No guaranteed approval or disbursement:** Eligibility checks highlight structural blockers and conditional verification items only — never approval guarantees.
5. **Sensitive data minimization:** No document uploads, passwords, OTPs, Aadhaar numbers, PANs, IFSCs, or full bank account numbers are requested. Free-text milestone notes, inquiry drafts, gap reports, and JSON/CSV exports are automatically redacted via `privacy.js`.
6. **Stale and illustrative records:**
   - `src-up-sch` (UP Scholarship Portal) carries `lastVerifiedDate: '2026-04-15'` to surface the `>180 days` stale warning relative to `2026-12-30`.
   - `src-legacy-api`, `src-conflicting-window`, and `src-expired-cycle` are explicitly flagged `dataKind: 'illustrative_edge_case'` to demonstrate transparent handling of unavailable APIs, conflicting bulletins, and expired academic cycles.

## Data-Update & Maintenance Process
1. Review official portal URLs, verification chains, and academic-year notices every **90–180 days** (update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js`).
2. When a notice moves, conflicts with an institutional bulletin, expires, or goes offline, update `dataStatus` (`stale`, `conflicting`, `expired`, or `unavailable`) and `notes` instead of deleting caveats or guessing URLs.
3. When adding a new state/UT, add its entry to `STATES_AND_JURISDICTIONS`, its official HTTPS source to `OFFICIAL_SOURCES`, any state-specific scheme track to `SCHEMES_CATALOG`, and any state-only document to `DOCUMENT_CATALOG` — plus corresponding tests in `engine.test.js`.
4. Citizens or contributors can use the **Sources & Updates** tab to generate a sanitized issue draft without personal data.
5. Re-run tests, lint, security lint, and production build after every catalog or rule change.

## Official Sources Referenced (`2026-12-29` / `2026-12-30`)
- National Scholarship Portal (NSP): `https://scholarships.gov.in/`
- PFMS: `https://pfms.nic.in/`
- DBT Bharat: `https://dbtbharat.gov.in/`
- NPCI: `https://www.npci.org.in/`
- RBI Complaint Management System (CMS): `https://cms.rbi.org.in/`
- CPGRAMS: `https://pgportal.gov.in/`
- UGC Scholarships: `https://www.ugc.gov.in/`
- Maharashtra MahaDBT: `https://mahadbt.maharashtra.gov.in/`
- Karnataka SSP: `https://ssp.postmatric.karnataka.gov.in/`
- Uttar Pradesh Scholarship Portal (flagged stale): `https://scholarship.up.gov.in/`
- West Bengal OASIS: `https://oasis.gov.in/`

## Verification Commands
```bash
npx vitest run src/features/stateScholarshipLifecycleReconciliation src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateScholarshipLifecycleReconciliation src/learn/routes/state-scholarship-lifecycle-disbursement-reconciliation.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateScholarshipLifecycleReconciliation src/learn/routes/state-scholarship-lifecycle-disbursement-reconciliation.js
npm run build
```
