# Informal Worker e-Shram Profile Correction and Benefit Discovery (`#7298`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/informal-worker-eshram-profile-correction-benefit-discovery`
  - Route registry file: [`src/learn/routes/informal-worker-eshram-profile-correction-benefit-discovery.js`](../src/learn/routes/informal-worker-eshram-profile-correction-benefit-discovery.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; **zero edits** to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or existing e-Shram modules).
- **Feature directory:** [`src/features/informalWorkerEShramHub/`](../src/features/informalWorkerEShramHub/)
  - `schema.js` — Strict validators for calendar-valid ISO dates, allowlisted HTTPS `.gov.in` / `.nic.in` official URLs, bounded enums, follow-up diary drafts, and local-admin source override inputs.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds e-Shram-specific redaction (Aadhaar/VID, 12-digit UAN, PAN, EPIC, mobile, email, IFSC, bank account, UPI, OTP/PIN/password, portal/grievance reference IDs, GPS coordinates, labeled names/DOB), disallowed key stripping (including file uploads), HTTPS URL sanitization, and OWASP CWE-1236 formula-safe CSV escaping.
  - `catalog.js` — Five service tracks (`registration_support`, `profile_correction`, `mobile_update`, `bank_npci_update`, `benefit_discovery`), 6 worker categories, 9 State/UT profiles (`MH`, `TN`, `KA`, `UP`, `DL`, `RJ`, `BR`, `WB`, `OTHER`), 4-tier authority hierarchy (`central`, `state`, `district`, `local_body`), e-Shram vs. upstream field matrix, separate linked schemes (PM-SYM, PM-JAY, PM SVANidhi, NFSA/ONORC, State BOCW/unorganised boards), evidence checklist, 5-step escalation ladder, glossary, helplines (`14434`, `1930`, `112`, `15100`), and official source registry with transparent degraded-data records.
  - `engine.js` — Pure, deterministic freshness evaluation (`>90d` aging, `>180d` stale, expiry detection), local-admin override merging, KPI computation, 4-tier jurisdiction-aware routing, OTP-loss/duplicate-UAN/State-board/EPFO-ESIC-exclusion/fraud branching, scheme filtering, redacted brief generation, gap-report validation (blocks sensitive values without echoing them), and formula-safe audit CSV export.
  - `storage.js` — Strictly opt-in consent-gated `localStorage` persistence (writes zero bytes unless consent is checked), pre-save redaction, one-click wipe, and SSR/restricted-storage in-memory fallback.
  - `translations.js` — Bilingual UI copy (`en`, `hi`) and non-color-only badge descriptors (`symbol + text`).
  - `CitizenPanels.jsx` — Upstream matrix, filterable benefit discovery, tailored evidence checklist & redacted brief builder, escalation ladder & local follow-up diary, filterable official sources directory, gap-report queue form, and glossary/helplines.
  - `AdminPanel.jsx` — Local browser-simulation Administrator Maintenance Console with freshness KPIs, validated source metadata override editor, citizen gap-report review queue, maintenance audit log, OWASP CWE-1236 formula-safe CSV preview, single-override revert, and reset-all controls.
  - `InformalWorkerEShramHub.jsx` — Main accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), with skip link, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live` announcements, offline indicator, and UI state preview controls.
  - `workspace.css` — Mobile-first responsive styles with `:focus-visible`, `>=44px` touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Relationship to Existing Modules
Leaves existing e-Shram and unorganised-worker modules untouched (`src/features/eshramProfileCorrectionGuide/`, `src/features/unorganised-worker-e-shram-profile-correction/`, `src/features/unorganisedWorkerSchemeLinkageGuide/`, `src/features/unorganisedWorkerResolution/`).

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with MoLE, e-Shram, UIDAI, NPCI, EPFO, ESIC, NHA, MoHUA, or any State Labour/Welfare Board. Nothing entered here leaves the browser, no applications or grievances are filed, and no benefit outcome is guaranteed.
2. **Registration alone does not guarantee benefits:** e-Shram issues a UAN in the National Database of Unorganised Workers (NDUW). Separate schemes (PM-SYM, PM-JAY, PM SVANidhi, NFSA/ONORC, State BOCW/gig/domestic boards) enforce their own age, occupation, income, and separate enrolment rules.
3. **No live status integration:** Live e-Shram UAN status, NPCI Aadhaar DBT mapper status, and DBT payout tracking cannot be checked here; `src_live_status_unavailable` discloses this explicitly with `sourceUrl: null`.
4. **Transparent degraded-data disclosures:**
   - `src_csc_fee_conflict` (`conflicting`) — Highlights free online self-service / free new CSC registration vs. notified assisted CSC update fee rules.
   - `src_bocw_central` & `src_mh_labour` (`conflicting`) — Central e-Shram vs. separate State welfare board requirements.
   - `src_up_labour` & `src_rj_labour` — Auto-evaluated as `aging` (`>90 days`).
   - `src_dl_legacy_snapshot` (`lastVerifiedDate: '2026-04-10'`) — Auto-promoted to `stale` (`>180 days` relative to `2026-12-29`).
   - `src_missing_state_portal` (`missing`, `sourceUrl: null`) — Transparently discloses unindexed Bihar/West Bengal direct board URLs and district SLA turnaround days.
   - `src_expired_camp_window` (`expiresOn: '2026-06-30'`, `illustrative_edge_case`) — Demonstrates expiry disclosure without inventing an extension.
   - `src_live_status_unavailable` (`unavailable`, `sourceUrl: null`) — Explicitly notes absence of live portal/DBT integration.
5. **Privacy & data minimization:** Zero file uploads accepted. Warns users against entering Aadhaar, 12-digit UAN, OTP, PIN, password, mobile, email, bank account, IFSC, UPI, or portal reference numbers. Storage is opt-in only and automatically redacted before persistence.
6. **Local admin simulation:** Admin overrides and gap-report triage run strictly in the browser to preview maintenance workflows and do not mutate live government portals or repository files.

## Content-Update & Maintenance Procedure
1. Audit official HTTPS `.gov.in` / `.nic.in` links, fee circulars, State welfare board notices, and scheme portals every **90–180 days**.
2. Verify every change against the live official HTTPS portal before updating `lastVerifiedDate`, `expiresOn`, `freshnessState`, and `ruleVersion` in `catalog.js`.
3. Never delete caveats silently or guess missing URLs/SLAs; record them transparently with `missing`, `conflicting`, `stale`, `expired`, or `unavailable` status.
4. Use **9. Admin Console** to preview validated overrides, review locally queued citizen gap reports, and export an OWASP CWE-1236 formula-safe audit CSV before submitting a verified pull request to `catalog.js`.
5. Keep `src/features/informalWorkerEShramHub/privacyAndSchema.test.js`, `engine.test.js`, `InformalWorkerEShramHub.test.jsx`, and `InformalWorkerEShramHub.ssr.test.jsx` passing after any catalog update.

## Verification Commands
```bash
npx vitest run src/features/informalWorkerEShramHub src/learn/LearnRoutes.test.jsx
npx eslint src/features/informalWorkerEShramHub src/learn/routes/informal-worker-eshram-profile-correction-benefit-discovery.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/informalWorkerEShramHub src/learn/routes/informal-worker-eshram-profile-correction-benefit-discovery.js
npm run contracts:check
npm run build
```
