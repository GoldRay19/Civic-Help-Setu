# Apprenticeship Stipend Non-Payment and Contract Grievance Workflow (#6941)

Route: `/learn/apprenticeship-stipend-non-payment-contract-grievance-workflow` (auto-discovered via `src/learn/routes/apprenticeship-stipend-non-payment-contract-grievance-workflow.js` — zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, locale JSONs, or backend files).

## Scope & Non-Delivery Boundary
This module is an **independent information and navigation aid only**. Civic Help Setu does **not** register apprenticeship contracts, release or approve stipends, verify DBT payouts, adjudicate statutory apprentice status, dispatch emergency services, guarantee outcomes, or submit complaints to any government authority.

It explicitly distinguishes registered statutory apprentices (**NAPS**, **NATS 2.0**) from state-linked programmes and unregistered trainees, interns, or regular employees (**Section 18, Apprentices Act, 1961**).

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Models **four jurisdiction tiers** (`central`, `state`, `district`, `local_body`) across mapped States/UTs (`MH`, `TN`, `KA`, `UP`), partially mapped States/UTs (`DL`, `WB`, `GJ`, `RJ` — `[INCOMPLETE]`), and an explicit `unmapped_state_ut` fallback (`[UNAVAILABLE]`). Includes pathway definitions, eight grievance categories, Rule 11 / G.S.R. 610(E) reference stipend bands, privacy-minimized offline document checklist items, six process stages, seven status explanations, safe escalation actions, urgent helplines (`112`, `15100`, `1930`, `1098`), and `OFFICIAL_SOURCES` with provenance metadata.
2. **Schema & Provenance Validation (`schema.js`):** Enforces calendar-valid ISO dates (`YYYY-MM-DD`), allowlisted HTTPS official authority URLs (`.gov.in`, `.nic.in`, `education.gov.in`, `boat-srp.com`, `boatnr.org`), strict `validateSourceRecord()`, normalized `validateGuideState()`, and structural `validateCorrectionInput()`.
3. **Privacy & Data Minimization (`privacy.js`):** Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Recursively strips disallowed upload/credential/biometric/ID keys, redacts Aadhaar, PAN, phone, email, OTP/PIN/CVV, bank account, IFSC, UPI, contract/NAPS/NATS/CPGRAMS/FIR refs, coordinates, tokens, and labeled personal names. Strips query/fragment parts from exported URLs and neutralizes CSV formula injection (CWE-1236).
4. **Pure Workflow Engine (`engine.js`):**
   - `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) to `[OUTDATED]`, and preserves `[CONFLICT]`, `[INCOMPLETE]`, `[UNAVAILABLE]`, and `[ILLUSTRATIVE DEMO]` badges distinctly.
   - `evaluateStipendBenchmark()` compares monthly stipend input against Rule 11 pre-revision and G.S.R. 610(E) floors without issuing binding calculations or applying apprenticeship floors to unregistered trainees.
   - `resolveGuidancePlan()` outputs the four-tier authority matrix (respecting urban vs. rural desks and unmapped State/UT fallbacks), tailored offline document checklist, process stages, status guidance, safe escalation ladder (bypassing the local desk when retaliation/anonymity/safety flags are set, and prioritizing `112`/`1098`/`1930`/`15100`), point-of-use sources, and degraded-data alerts.
   - `buildRedactedExport()` creates local-only `.txt`, `.json`, and `.csv` exports.
   - `buildCorrectionReportDraft()` validates inputs and blocks sensitive strings **without echoing raw values**, returning an unsent local JSON draft.
5. **Consent-Gated Local Storage (`storage.js`):** Writes **zero** data to `localStorage` unless explicit user consent is enabled. Sanitizes and redacts before saving, falls back safely to session memory when `localStorage` throws or is unavailable, and immediately wipes state on one-click clear or consent withdrawal.
6. **Accessible UI (`ApprenticeshipStipendGrievanceWorkflow.jsx`, `WorkflowPanels.jsx`, `workspace.css`, `translations.js`):** Single `<h1>` via `StandardPageHeader`, `AsyncStateContainer` (`loading`, `empty`, `error` with retry), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` indicator, English/Hindi copy toggle, responsive `>=44px` controls, and inline official source URLs + verification dates at the point of use.
7. **Zero Server Transmission:** Nothing leaves the browser. Zero file uploads, cookies, analytics, or backend endpoints. External official links use `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every item in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS official `sourceUrl`, calendar-valid `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`). Unknown `publishedAt`/`effectiveDate` remain `null`.
2. **Freshness Threshold:** Verified sources older than **90 days** show `[AGING]`; older than **180 days** automatically promote to `[OUTDATED]` (demonstrated by `src_old_stipend_snapshot`).
3. **Degraded Data States:**
   - **`[CONFLICT]`:** `src_gsr_610e` documents differences between older 2019 stipend floors / minimum-wage-percentage summaries and G.S.R. 610(E) (₹6,800–₹12,300 effective 11 Sep 2025).
   - **`[INCOMPLETE]`:** `src_incomplete_state_slas` and states `DL`, `WB`, `GJ`, `RJ` where direct state grievance URLs or uniform SLAs are not pinned locally.
   - **`[UNAVAILABLE]`:** `unmapped_state_ut` falling back to verified central directories (`services.india.gov.in`, `dgt.gov.in`, `pgportal.gov.in`).
   - **`[OUTDATED]`:** Records with `lastVerifiedAt` >180 days prior to `GUIDE_META.referenceDate`.
   - **`[ILLUSTRATIVE DEMO]`:** `src_illustrative_walkthrough` is explicitly tagged and never treated as an official ruling.
4. **Update Procedure:** Verify the live HTTPS official portal/Gazette notification, update `lastVerifiedAt`, `ruleVersion`, and dates in `catalog.js`, then run all verification commands below.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Choose an issue type, enter the affected State/UT/pathway/authority scope, optional official HTTPS URL, and a factual summary (`15–1200` chars, zero personal data).
3. Submit to generate an **unsent local JSON draft** (personal data is blocked automatically without echoing matched values).
4. File a GitHub issue or pull request updating `src/features/apprenticeshipStipendContractGrievance/catalog.js` with the verified source details.

## Verification Commands
```bash
npx vitest run src/features/apprenticeshipStipendContractGrievance src/learn/LearnRoutes.test.jsx
npx eslint src/features/apprenticeshipStipendContractGrievance src/learn/routes/apprenticeship-stipend-non-payment-contract-grievance-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/apprenticeshipStipendContractGrievance src/learn/routes/apprenticeship-stipend-non-payment-contract-grievance-workflow.js
npm run build
```
