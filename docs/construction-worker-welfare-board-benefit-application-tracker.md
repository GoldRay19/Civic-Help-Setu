# Construction Worker Welfare Board Benefit Application Tracker (`#7273`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/construction-worker-welfare-board-benefit-application-tracker`
  - Registry file: [`src/learn/routes/construction-worker-welfare-board-benefit-application-tracker.js`](../src/learn/routes/construction-worker-welfare-board-benefit-application-tracker.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving shared files untouched).
- **Feature directory:** [`src/features/constructionWorkerBenefitApplicationTracker/`](../src/features/constructionWorkerBenefitApplicationTracker/)
  - `schema.js` — Strict ISO calendar date validation, enum guards, eligibility/tracker/correction validators, and default state.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for BOCW/welfare reference IDs, IFSC, UPI, bank account numbers, OTPs, and address tokens; HTTPS-only URL sanitizer (origin + path); RFC 4180 CSV formula-injection neutralization.
  - `catalog.js` — Central statutory references (BOCW Act 1996, Cess Act 1996, MoLE, e-Shram, CPGRAMS), 8 verified state BOCW Welfare Board profiles + generic fallback, all 6 benefit workflows (`registration`, `renewal`, `education`, `maternity`, `pension`, `accident`), document matrix, application lifecycle stages, appeal/escalation ladder, plain-language glossary, and 3 explicitly labeled `illustrative_edge_case` source records (`conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure, deterministic functions for source freshness (`>180 days` stale detection, missing/future/conflicting/expired/unavailable handling), board-specific eligibility & contribution checks (Sec 12 age 18–59 & 90 work days, Sec 14 age 60, Sec 16 1-year non-payment cessation, Sec 17 condonation guidance), document matrix lookup, escalation path resolution, application summary metrics, privacy-safe summary text, JSON/CSV exports, and gap-report draft builder.
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction, schema normalization, quota warning handling, and SSR/in-memory fallback.
  - `translations.js` — Bilingual plain-language UI copy (`en`, `hi`).
  - `TrackerPanels.jsx` — Accessible panels for eligibility/contribution checks, document matrix, local application tracker, appeal/escalation ladder, official source directory, gap reporting, and glossary.
  - `ConstructionWorkerBenefitApplicationTracker.jsx` — Responsive, keyboard-accessible main workspace reusing `StandardPageHeader` and `LoadingState` / `ErrorState` / `EmptyState`.
  - `workspace.css` — Mobile-first styles prefixed with `.cwbat-` featuring `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Independent informational tool:** Civic Help Setu is not affiliated with any central or state Construction Worker Welfare Board. This tool never submits applications, verifies live records, or guarantees approvals.
2. **No sensitive personal data collection:** Citizens are never asked for Aadhaar, PAN, bank account numbers, OTPs, mobile numbers, or registration IDs. Any accidentally typed identifier patterns are automatically redacted before local storage or export.
3. **No invented fees, benefit amounts, or SLAs:** State-specific fee amounts, renewal cycles, benefit rupee payouts, waiting periods, and statutory appeal deadlines change by board circular and are explicitly marked unverified with a link to the official portal.
4. **Emergency-first accident guidance:** For the `accident` workflow, emergency medical care / `112` is surfaced ahead of paperwork.
5. **Statutory appeal vs. service grievance:** CPGRAMS is explicitly distinguished as a service-delivery grievance channel that cannot overturn a statutory board eligibility order.
6. **Transparent edge-case records:**
   - `src-upbocw` uses `lastVerifiedDate: '2026-04-15'` (`>180 days` relative to `2026-12-30`) to demonstrate live stale-source warnings.
   - `src-edge-conflicting`, `src-edge-expired`, and `src-edge-unavailable` are explicitly flagged `dataKind: 'illustrative_edge_case'` to demonstrate honest handling of conflicting, expired, and missing official circulars.

## Official Sources Reviewed (`2026-12-30`)
- Building and Other Construction Workers (RECS) Act, 1996: `https://www.indiacode.nic.in/`
- BOCW Welfare Cess Act, 1996: `https://www.indiacode.nic.in/`
- Ministry of Labour & Employment: `https://labour.gov.in/`
- e-Shram Portal: `https://eshram.gov.in/`
- CPGRAMS (DARPG): `https://pgportal.gov.in/`
- Maharashtra (MBOCWWB): `https://mahabocw.in/`
- Delhi (DBOCWWB): `https://bocw.delhi.gov.in/`
- Tamil Nadu (TNCWWB): `https://tnuwwb.tn.gov.in/`
- Karnataka (KBOCWWB): `https://kbocwwb.karnataka.gov.in/`
- Kerala (KBOCWWB): `https://kbocwwboard.kerala.gov.in/`
- Uttar Pradesh (UPBOCW): `https://upbocw.in/` *(flagged stale — re-verify directly)*
- West Bengal (WBBOCWWB): `https://bocwwb.wb.gov.in/`
- Gujarat (GBOCWWB): `https://bocwwb.gujarat.gov.in/`

## Data Update & Maintenance Process
1. Review official board URLs, circulars, and scheme notifications every **90–180 days**.
2. Update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js` only after checking the authoritative portal or gazette.
3. If an official URL breaks, conflicts with a district notice, or expires, mark `dataStatus` as `'unavailable'`, `'conflicting'`, or `'expired'` rather than guessing or linking to unofficial mirrors.
4. Contributors can use **Tab 6 (Report Data Gap)** to draft a redacted, structured issue note.
5. Re-run the verification suite below after any rule or catalog update.

## Verification Commands
```bash
npx vitest run src/features/constructionWorkerBenefitApplicationTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/constructionWorkerBenefitApplicationTracker src/learn/routes/construction-worker-welfare-board-benefit-application-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/constructionWorkerBenefitApplicationTracker src/learn/routes/construction-worker-welfare-board-benefit-application-tracker.js
npm run build
```
