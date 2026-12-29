# Public Hostel Safety, Maintenance and Student Complaint Escalation (#6942)

Route: `/learn/public-hostel-safety-maintenance-complaint-escalation` (auto-discovered via `src/learn/routes/public-hostel-safety-maintenance-complaint-escalation.js` — zero edits to shared routing, navigation, locale, or backend files).

## Scope & Non-Determination Boundary
This module is an **independent information and navigation aid only**. Civic Help Setu does **not** deliver, file, process, inspect, verify, or approve hostel complaints or government services. It is **not** a government service, legal determination engine, emergency dispatch system, or guarantee of outcome.

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Models **central** (UGC e-Samadhaan, National Anti-Ragging Helpline, CPGRAMS, FSSAI Food Safety Connect, MoSJE, MoTA/NESTS, MWCD/Mission Shakti, NCW, NHRC, NDMA, NALSA), **state** (Maharashtra, Delhi NCT, Uttar Pradesh, Karnataka, Tamil Nadu, Odisha, Rajasthan, Bihar, West Bengal, Gujarat, plus an explicit `unmapped_state_ut` fallback), **district** (DSWO/DWO, District Collector/Magistrate, District Fire Officer, District Food Safety Officer, District Anti-Ragging Committee, DLSA, and DCPU for minors), and **local-body/campus** (Hostel Warden/Superintendent, Chief Warden, GRC/Ombudsperson, ULB Sanitary/Building Officer, Gram Panchayat/Block Supervisor) authorities across four hostel types and eight issue categories.
2. **Validation & Privacy (`schema.js`, `privacy.js`):** Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Enforces calendar-valid ISO dates, HTTPS-only official URLs (`.gov.in`, `.nic.in`, `.ac.in`, and `antiragging.in`), deep stripping of disallowed upload/credential/biometric/ID keys, and redaction of Aadhaar, PAN, phone, email, OTP/PIN/CVV, tokens, student/roll/enrolment/mess IDs, room/bed references, complaint/FIR/UGC/CPGRAMS refs, bank/IFSC/UPI details, coordinates, and labeled personal names.
3. **Pure Workflow Engine (`engine.js`):**
   - Computes effective source freshness (`evaluateSourceStatus()`), automatically promoting any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) to `[OUTDATED]`.
   - Builds central/state/district/local-body authority matrices (respecting urban vs. rural differences and unmapped State/UT fallbacks).
   - Tailors document checklists, process stages, status explanations, and safe escalation ladders (prioritizing emergency `112`/`101`/`108`, minor safeguarding `1098`/DCPU, anti-ragging `1800-180-5522`, women safety `181`/NCW, and local-desk bypass when retaliation risk or anonymity is selected).
   - Produces redacted `.txt`/`.json` local exports and validated unsent correction-report drafts (blocking PII without echoing values).
4. **Consent-Gated Local Storage (`storage.js`):** Writes **zero** data to `localStorage` unless explicit consent is enabled. Sanitizes and redacts before persisting, falls back safely to in-memory state if `localStorage` is unavailable or throws, and clears saved data immediately on one-click clear or consent withdrawal.
5. **Accessible UI (`PublicHostelSafetyComplaintEscalationGuide.jsx`, `GuidePanels.jsx`, `workspace.css`):** Uses `StandardPageHeader` (single `<h1>`), `AsyncStateContainer` (`loading`, `empty`, `error` with retry), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` indicator, responsive `>=44px` controls, English/Hindi copy (`translations.js`), and inline official source freshness metadata at the point of use.
6. **Zero Data Transmission:** Nothing leaves the browser. Zero file uploads, cookies, analytics, or backend calls. External official links open with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS official `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** Any `verified` source older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) is automatically promoted to `[OUTDATED]`.
3. **Transparent Degraded Data States:**
   - **`conflicting` (`[CONFLICT]`):** Overlapping Warden/PWD/ULB maintenance responsibility notices.
   - **`incomplete` (`[INCOMPLETE]`):** Partially verified states (Bihar, West Bengal, Gujarat) and non-uniform caution-deposit/mess refund timelines.
   - **`unavailable` (`[UNAVAILABLE]`):** Unmapped States/UTs falling back to the National Portal directory.
   - **`outdated` (`[OUTDATED]`):** Historical snapshots older than 180 days (`src_old_sanitation_snapshot`, `lastVerifiedAt: '2026-04-10'`).
   - Non-official walkthrough examples are explicitly labeled `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live official HTTPS portal and latest circular, update `lastVerifiedAt`, `ruleVersion`, and `publishedAt`/`effectiveDate` (keep `null` when unknown — never fabricate dates), then re-run tests, ESLint, Security ESLint, and build.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Select an issue type, enter the affected geography/institution scope, optional official HTTPS URL, and a factual summary (`>=15` characters, zero personal data).
3. `buildCorrectionReportDraft()` validates inputs, **blocks sensitive strings without echoing them**, and outputs an unsent **local JSON draft**.
4. Submit verified corrections via a GitHub issue or pull request updating `src/features/publicHostelSafetyComplaintEscalation/catalog.js`.

## Privacy Guarantees
- Zero file uploads, room/ID card scans, or biometric captures.
- Zero server transmission, cookies, analytics, or live portal integration.
- Explicit consent-gated local persistence with pre-save redaction and one-click clear/withdrawal.
- Urgent safety situations route immediately to `112` / `101` / `108` / `181` / `1098` / `1800-180-5522` / `1930`.

## Verification Commands
```bash
npx vitest run src/features/publicHostelSafetyComplaintEscalation src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicHostelSafetyComplaintEscalation src/learn/routes/public-hostel-safety-maintenance-complaint-escalation.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicHostelSafetyComplaintEscalation src/learn/routes/public-hostel-safety-maintenance-complaint-escalation.js
npm run build
```
