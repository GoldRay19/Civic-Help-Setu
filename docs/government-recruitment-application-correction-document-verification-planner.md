# Government Recruitment Application Correction and Document Verification Planner (#6940)

Route: `/learn/government-recruitment-application-correction-document-verification-planner` (auto-discovered via `src/learn/routes/government-recruitment-application-correction-document-verification-planner.js` — zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, locale JSONs, or backend files).

## Scope & Non-Delivery Boundary
This module is an **independent information and navigation aid only**. Civic Help Setu does **not** accept applications, edit recruitment records, verify documents, determine eligibility, grant provisional appointments, dispatch emergency services, guarantee outcomes, or submit complaints to any government authority.

For image upload dimension/background checks specifically, it cross-links to the existing `/learn/government-exam-photo-signature-defect-correction` guide.

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Models **four jurisdiction tiers** (`central`, `state`, `district`, `local_body`) across mapped States/UTs (`Maharashtra`, `Tamil Nadu`, `Karnataka`, `Uttar Pradesh`), partially mapped States/UTs (`Delhi (NCT)`, `West Bengal`, `Gujarat`, `Rajasthan` — `[INCOMPLETE]`), and an explicit `unmapped_state_ut` fallback (`[UNAVAILABLE]`). Includes six recruitment pathways (UPSC, SSC, RRB, State PSC, District/Local Recruitment, PSU/Autonomous), nine correction/DV issue types, six correction-window states, seven status explanations, six process stages, tailored offline document preparation items, safe escalation steps, urgent helplines (`112`, `1930`, `15100`), and `OFFICIAL_SOURCES` with full provenance metadata.
2. **Schema & Provenance Validation (`schema.js`):** Enforces calendar-valid ISO dates (`YYYY-MM-DD`), allowlisted HTTPS official government URLs (`.gov.in`, `.nic.in`), `validateSourceRecord()`, normalized `validateGuideState()`, and structural `validateCorrectionInput()`.
3. **Privacy & Data Minimization (`privacy.js`):** Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Recursively strips disallowed upload/credential/biometric/ID keys, redacts Aadhaar, PAN, phone, email, OTP/PIN/CVV/password, bank account, IFSC, UPI, roll/registration/OTR/application/CPGRAMS/RTI reference numbers, labeled DOBs, coordinates, tokens, and labeled personal names. Strips query/fragment parameters from exported URLs and neutralizes CSV formula injection (CWE-1236).
4. **Pure Workflow Engine (`engine.js`):**
   - `evaluateSourceStatus()` automatically promotes `verified` records older than **90 days** to `[AGING]` and older than **180 days** to `[OUTDATED]` relative to `GUIDE_META.referenceDate` (`2026-12-28`), while preserving `[CONFLICT]`, `[INCOMPLETE]`, `[UNAVAILABLE]`, and `[ILLUSTRATIVE DEMO]` badges distinctly.
   - `resolveGuidancePlan()` builds the four-tier authority matrix (differentiating urban vs. rural local-body desks and unmapped State/UT fallbacks), tailored offline document checklist (mandatory vs. conditional), process stages, status explanation, safe escalation ladder (bypassing the local desk when fraud/bribery/retaliation flags are checked and highlighting `1930`/`15100`), point-of-use sources, and degraded-data alerts.
   - `buildRedactedExport()` generates local-only `.txt`, `.json`, and `.csv` exports.
   - `buildCorrectionReportDraft()` validates inputs and blocks personal/sensitive data **without echoing raw values**, returning an unsent local JSON draft.
5. **Consent-Gated Local Storage (`storage.js`):** OFF by default — writes **zero** data to `localStorage` unless explicit user consent is enabled. Sanitizes and redacts before saving, falls back safely to in-memory state if `localStorage` throws or is unavailable, and immediately wipes saved data on one-click clear or consent withdrawal.
6. **Accessible UI (`GovtRecruitmentCorrectionDvPlanner.jsx`, `PlannerPanels.jsx`, `workspace.css`, `translations.js`):** Single `<h1>` via `StandardPageHeader`, `AsyncStateContainer` (`loading`, `empty`, `error` with retry), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` indicator, English/Hindi toggle, responsive `>=44px` controls, and inline official links + verification dates at the point of use.
7. **Zero Server Transmission:** Nothing leaves the browser. Zero file uploads, cookies, analytics, or backend endpoints. External official links use `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every item in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS official `sourceUrl`, calendar-valid `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`). Unknown `publishedAt`/`effectiveDate` remain `null`.
2. **Freshness Thresholds:** Verified sources older than **90 days** show `[AGING]` (demonstrated by `src_dopt_provisional_dv`); older than **180 days** automatically promote to `[OUTDATED]` (demonstrated by `src_old_recruitment_notice_snapshot`).
3. **Degraded Data States:**
   - **`[CONFLICT]`:** `src_obc_ews_cutoff_conflict` (crucial-date vs. closing-date OBC-NCL/EWS certificate variance across notices) and `src_self_attestation_conflict` (DoPT self-attestation norms vs. statutory affidavit demands).
   - **`[INCOMPLETE]`:** `src_incomplete_state_dv_slas` and states `delhi`, `west_bengal`, `gujarat`, `rajasthan`.
   - **`[UNAVAILABLE]`:** `unmapped_state_ut` falling back to verified central directories (`services.india.gov.in`, `pgportal.gov.in`).
   - **`[OUTDATED]`:** `src_old_recruitment_notice_snapshot` (`lastVerifiedAt` >180 days before `GUIDE_META.referenceDate`).
   - **`[ILLUSTRATIVE DEMO]`:** `src_illustrative_dv_scenario` is explicitly tagged and never treated as an official rule.
4. **Update Procedure:** Verify the live HTTPS official portal/notice, update `lastVerifiedAt`, `ruleVersion`, and dates in `catalog.js`, then run all verification commands below.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Choose an issue type, enter the affected State/UT/pathway/authority scope, optional official HTTPS URL (`.gov.in`/`.nic.in`), and a factual summary (`15–1200` chars, zero personal data).
3. Submit to generate an **unsent local JSON draft** (personal/sensitive strings are blocked without echoing matched values).
4. Submit a GitHub issue or pull request updating `src/features/govtRecruitmentCorrectionDvPlanner/catalog.js` with verified details.

## Verification Commands
```bash
npx vitest run src/features/govtRecruitmentCorrectionDvPlanner src/learn/LearnRoutes.test.jsx
npx eslint src/features/govtRecruitmentCorrectionDvPlanner src/learn/routes/government-recruitment-application-correction-document-verification-planner.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/govtRecruitmentCorrectionDvPlanner src/learn/routes/government-recruitment-application-correction-document-verification-planner.js
npm run build
```
