# Legal Aid Eligibility & DLSA/SLSA Navigator (#7309)

Route: `/learn/legal-aid-eligibility-dlsa-navigator` (auto-discovered via `src/learn/routes/legal-aid-eligibility-dlsa-navigator.js` — zero edits required to `App.jsx` or shared routing files).

## Scope & Safeguards
Civic Help Setu is an **independent informational platform**. This navigator:
- Is **not** affiliated with NALSA, any SLSA, DLSA, TLSC, HCLSC, SCLSC, or government department.
- Does **not** determine legal aid eligibility, submit applications, connect to live LSAMS databases, or guarantee any legal outcome.
- Never collects unnecessary sensitive personal data or accepts file uploads.
- Directs urgent safety/emergency or custody situations immediately to emergency services (`112`), Prison Legal Aid Clinics, or the NALSA reference helpline (`15100`).

## Features & Architecture
1. **`catalog.js`**: Official source registry (HTTPS `.gov.in` / `.nic.in` only), Section 12(a)–(h) eligibility rules, fee & deadline transparency entries, state/UT routing profiles, authority directory, matter types, document checklist items, progress stages, escalation ladder, and plain-language glossary.
2. **`schema.js`**: Strict validation for source records, ISO dates (`YYYY-MM-DD`), upload key stripping, citizen progress notes, and correction reports.
3. **`privacy.js`**: Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus legal-aid-specific redaction for OTP/PIN, IFSC, UPI, bank account numbers, CNR case IDs, LSAMS/DLSA/FIR/CASE/UDID references, and labeled personal names. Enforces strict HTTPS `.gov.in` / `.nic.in` URLs with query stripping.
4. **`storage.js`**: **Consent-gated** browser-only `localStorage` persistence with automatic pre-save redaction, safe in-memory fallback, and one-click clear / consent withdrawal.
5. **`engine.js`**: Pure deterministic logic for jurisdiction-aware routing, automatic 180-day staleness promotion (`[OUTDATED]`), directory filtering, tailored document checklists, redacted progress notes & exports (`.txt`/`.json`), administrator source-audit summarization, and local-only draft builders.
6. **`NavigatorPanels.jsx`**: Citizen workflow panels (`1. Eligibility & Route`, `2. DLSA / SLSA Directory`, `3. Documents & Fees`, `4. Application Progress`, `5. Follow-Up & Glossary`, `7. Report Issue`).
7. **`AdminMaintenancePanel.jsx`**: Administrator / maintainer governance panel (`6. Admin: Maintenance`) showing freshness audit counts, full source provenance table, record validator, JSON patch draft builder, and local draft CRUD.
8. **`LegalAidDlsaNavigator.jsx` & `workspace.css`**: Accessible shell with `StandardPageHeader` (single `<h1>`), `LoadingState` / `EmptyState` / `ErrorState` from `AsyncStatePanel`, skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` banner, and English/Hindi UI toggle (`translations.js`).

## Assumptions & Data Transparency
- **No fabricated values:** State-specific Section 12(h) rupee income ceilings, office phone numbers, sitting hours, and lawyer-allotment SLA days are intentionally not hardcoded unless backed by a currently verified official notification.
- **Explicit status badges:** Every rule, fee, deadline, and authority link displays its official source URL, jurisdiction, `lastVerifiedAt` date, and freshness badge (`[VERIFIED]`, `[OUTDATED]`, `[INCOMPLETE]`, `[CONFLICT]`, `[UNAVAILABLE]`).
- **Automatic staleness:** Any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-29`) is automatically promoted to `[OUTDATED]` (currently demonstrated by the `dl-nalsa-directory` snapshot from `2026-03-10`).
- **No live integration:** The Application Progress tab is strictly a private local log; it never implies live LSAMS synchronization.

## Update & Maintenance Procedure
1. Open **`6. Admin: Maintenance`** to inspect freshness counts and review `[OUTDATED]`, `[INCOMPLETE]`, `[CONFLICT]`, or `[UNAVAILABLE]` records.
2. Verify the live HTTPS `.gov.in` or `.nic.in` portal manually before updating any rule, fee, deadline, or authority record.
3. Validate the proposed entry using the **Validate & Build Source Update Draft** form to confirm required fields (`id`, `title`, `authority`, `jurisdiction`, `tier`, HTTPS `.gov.in`/`.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `ruleVersion`, `freshnessState`, `dataKind`).
4. Copy the validated JSON patch into a pull request updating `src/features/legalAidDlsaNavigator/catalog.js` and bump `GUIDE_META.referenceDate` if performing a full re-verification cycle.
5. Re-run tests, lint, security lint, and build checks before merging.

## Verification Commands
```bash
npx vitest run src/features/legalAidDlsaNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/legalAidDlsaNavigator src/learn/routes/legal-aid-eligibility-dlsa-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/legalAidDlsaNavigator src/learn/routes/legal-aid-eligibility-dlsa-navigator.js
npm run build
```
