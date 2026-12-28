# Construction Worker Welfare Board Registration & Benefit Claim Tracker (#6944)

Route: `/learn/construction-worker-welfare-board-registration-benefit-claim-tracker` (auto-discovered via `src/learn/routes/construction-worker-welfare-board-registration-benefit-claim-tracker.js` — zero edits to shared routing, navigation, locale, or backend files).

## Scope & Non-Determination Boundary
This module is an **independent information and navigation aid only**. Civic Help Setu does **not** deliver, process, verify, or approve government registrations or welfare benefit claims. It is **not** a government service, State BOCW Welfare Board portal integration, legal determination engine, emergency dispatch system, or guarantee of registration approval or benefit outcome.

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Models central (MoLE / BOCW Act 1996 / Cess Act 1996 / e-Shram / CPGRAMS / NALSA), state (Maharashtra MBOCWWB, Delhi DBOCWWB, Uttar Pradesh UPBOCW, Karnataka KBOCWWB, Tamil Nadu TNCWWB, Gujarat GBOCWWB, Punjab PBOCWWB, Assam ABOCWWB, and an explicit unmapped State/UT fallback), district (District Labour Office / Registering Officer / ALC / WFC / DLSA), and local-body (CSC / Gram Panchayat / Urban Local Body Ward Officer / registered Trade Union) authorities, workflow tasks, trade categories, tailored document items, claim lifecycle stages, status code explanations, benefit categories, escalation ladder, and vetted HTTPS official source records.
2. **Validation & Privacy (`schema.js`, `privacy.js`):** Reuses shared helpers from `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Enforces strict calendar-valid ISO dates, HTTPS-only official URLs (`.gov.in`, `.nic.in`, and the verified statutory state board hosts `mahabocw.in` and `upbocw.in`), disallowed upload key stripping, and redaction of Aadhaar, PAN, EPIC/Passport, phone, email, OTP/PIN/CVV, secrets/tokens, bank accounts, IFSC, UPI, card numbers, BOCW/e-Shram/board/ration IDs, claim/registration/grievance references, coordinates, and labeled personal names.
3. **Pure Workflow Engine (`engine.js`):** Computes jurisdiction-aware routing plans, automatically flags `verified` records older than **180 days** from `GUIDE_META.referenceDate` as `[OUTDATED]`, generates tailored document checklists (including 90-day work-certificate issuer alternatives), maps process stages and claim status explanations, evaluates benefit claim timeline readiness locally (without predicting approval), validates correction report drafts, and generates redacted `.txt`/`.json` exports.
4. **Consent-Gated Local Storage (`storage.js`):** Writes **zero** data to `localStorage` unless the user explicitly checks the consent checkbox. Falls back safely to in-memory storage if `localStorage` is unavailable or throws, redacts sensitive fields before persisting, and deletes saved data immediately on one-click clear or consent withdrawal.
5. **Accessible UI (`ConstructionWorkerBenefitClaimTracker.jsx`, `TrackerPanels.jsx`, `workspace.css`):** Uses `StandardPageHeader` (single `<h1>`), `AsyncStateContainer` (`loading`, `empty`, `error` with retry), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` detection, responsive `>=44px` controls, and English/Hindi UI copy (`translations.js`).
6. **Zero Data Transmission:** Nothing leaves the browser. There are no file uploads, no analytics events, and no backend API submissions. Official portal links open directly in a new tab with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS official `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) to `[OUTDATED]`.
3. **Transparent Degraded Data States:**
   - **`conflicting` (`[CONFLICT]`):** Sources whose published wording conflicts (e.g., Maharashtra MBOCWWB's "more than 90 days" wording vs. "90-day certificate" label, the 13 August 2025 fee waiver notice vs. older fee figures, and Punjab PBOCWWB's conflicting scheme PDF references).
   - **`incomplete` (`[INCOMPLETE]`):** Partially verified rules where key operational details such as grace-period days or fee schedules are not confirmed (e.g., Gujarat GBOCWWB and Assam ABOCWWB).
   - **`unavailable` (`[UNAVAILABLE]`):** Unmapped States/UTs and unverified offline district counter schedules.
   - **`outdated` (`[OUTDATED]`):** Verified snapshots older than 180 days (e.g., a Delhi rule snapshot dated `2026-04-15`).
   - Non-official walkthrough examples are explicitly marked `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live official HTTPS portal and current circular/gazette notification, update `lastVerifiedAt`, `ruleVersion`, and `publishedAt` / `effectiveDate` (keep `null` when unknown — never fabricate dates), then re-run Vitest, ESLint, Security ESLint, and Vite build checks.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Select an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter the affected geography, optional official HTTPS URL, and a summary (`>=15` characters, zero personal data).
3. `buildCorrectionReportDraft()` validates inputs, **blocks sensitive strings without echoing them**, and outputs an unsent **local JSON draft**.
4. Submit verified corrections via a GitHub issue or pull request updating `src/features/constructionWorkerBenefitClaimTracker/catalog.js`.

## Privacy Guarantees
- Zero file uploads or biometric captures anywhere in the workflow.
- Zero server transmission, cookies, analytics, or Welfare Board portal integration.
- Explicit consent-gated browser-only persistence with automatic pre-save redaction and one-click clear.
- Worksite accidents or acute medical emergencies direct residents immediately to official emergency services (`112` / ambulance `108`), and unlawful fee demands or fraud direct users to anti-corruption / Vigilance channels and Cybercrime Helpline (`1930` / `cybercrime.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/constructionWorkerBenefitClaimTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/constructionWorkerBenefitClaimTracker src/learn/routes/construction-worker-welfare-board-registration-benefit-claim-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/constructionWorkerBenefitClaimTracker src/learn/routes/construction-worker-welfare-board-registration-benefit-claim-tracker.js
npm run build
```
