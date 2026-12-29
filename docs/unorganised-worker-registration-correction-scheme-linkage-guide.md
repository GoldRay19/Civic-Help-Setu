# Unorganised Worker Registration Correction & Scheme Linkage Guide (#6945)

Route: `/learn/unorganised-worker-registration-correction-scheme-linkage-guide` (auto-discovered via `src/learn/routes/unorganised-worker-registration-correction-scheme-linkage-guide.js` — zero edits to shared routing or navigation files).

## Scope & Non-Determination Boundary
This module is an **independent information and navigation aid only**. It is **not** a government service, e-Shram registration or update portal, State welfare board integration, eligibility determination engine, legal determination, emergency dispatch service, or guarantee of registration approval or benefit outcome.

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Models central (MoLE/e-Shram/UIDAI/EPFO/ESIC/PM-JAY/NFSA), state (Maharashtra, Tamil Nadu, Karnataka, Rajasthan, Uttar Pradesh, Delhi NCT, and Other State/UT fallback), district (District Labour Office/ALC/DLSA), and local-body (CSC/Gram Panchayat/ULB/Town Vending Committee) authorities, worker categories, task types, document items, process stages, status explanations, scheme linkages, escalation ladder, and vetted HTTPS `.gov.in` / `.nic.in` official source records.
2. **Validation & Privacy (`schema.js`, `privacy.js`):** Reuses shared helpers from `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Enforces strict ISO dates, HTTPS `.gov.in` / `.nic.in` URLs, disallowed upload key stripping, and redaction of Aadhaar, e-Shram UAN/board IDs, PAN, EPIC/Passport, phone, email, OTP/PIN/CVV, secrets/tokens, bank accounts, IFSC, UPI, card numbers, grievance references (`SRV-`/`GRV-`/`TKN-`/`ESH-`/`GMS-`/`BOCW-`/`CLM-`/`REG-`), coordinates, and labeled personal names.
3. **Pure Engine (`engine.js`):** Resolves jurisdiction-aware pathways, automatically flags `verified` records older than **180 days** as `[OUTDATED]`, generates tailored document checklists, filters applicable scheme linkages without implying automatic approval, validates local correction report drafts, and builds redacted `.txt`/`.json` exports.
4. **Consent-Gated Local Storage (`storage.js`):** Writes **zero** data to `localStorage` unless the user explicitly checks the consent checkbox. Falls back safely to in-memory storage if `localStorage` throws or is unavailable, redacts sensitive fields before persisting, and deletes saved data on one-click clear or consent withdrawal.
5. **Accessible UI (`UnorganisedWorkerSchemeLinkageGuide.jsx`, `GuidePanels.jsx`, `workspace.css`):** Uses `StandardPageHeader` (single `<h1>`), `AsyncStateContainer` (`loading`, `empty`, `error`), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` detection, responsive `>=44px` controls, and English/Hindi UI copy (`translations.js`).
6. **Zero Data Transmission:** Nothing leaves the browser. External official links open `.gov.in` / `.nic.in` portals directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) to `[OUTDATED]`.
3. **Transparent Degraded Data States:**
   - **`conflicting` (`[CONFLICT]`):** Central e-Shram self-update vs. State Labour/BOCW board requirements (e.g., Maharashtra / central BOCW coordination).
   - **`incomplete` (`[INCOMPLETE]`):** Partially verified State-specific checklists (e.g., Uttar Pradesh snapshot gap).
   - **`unavailable` (`[UNAVAILABLE]`):** Unmapped States/UTs and unverified offline counter schedules.
   - **`outdated` (`[OUTDATED]`):** Records older than 180 days (e.g., Delhi NCT snapshot from `2026-04-15`).
   - Non-official example rows are explicitly tagged `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live HTTPS `.gov.in` / `.nic.in` portal and current circular, update `lastVerifiedAt` and `ruleVersion`, and re-run Vitest, ESLint, Security ESLint, and Vite build checks.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Choose an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter affected geography, optional HTTPS `.gov.in` / `.nic.in` URL, and a summary (>=15 chars, zero personal data).
3. `buildCorrectionReportDraft()` validates inputs, blocks sensitive strings **without echoing them**, and outputs an unsent **local JSON draft**.
4. Submit verified corrections via a GitHub issue or pull request updating `src/features/unorganisedWorkerSchemeLinkageGuide/catalog.js`.

## Privacy Guarantees
- Zero file uploads accepted anywhere in the workflow.
- Zero server transmission, analytics, or e-Shram portal integration.
- Consent-gated browser-only persistence with automatic redaction and one-click clear.
- Emergency guidance directs users to official services (`112`) and fraud reporting to Cybercrime Helpline (`1930` / `cybercrime.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/unorganisedWorkerSchemeLinkageGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/unorganisedWorkerSchemeLinkageGuide src/learn/routes/unorganised-worker-registration-correction-scheme-linkage-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/unorganisedWorkerSchemeLinkageGuide src/learn/routes/unorganised-worker-registration-correction-scheme-linkage-guide.js
npm run build
```
