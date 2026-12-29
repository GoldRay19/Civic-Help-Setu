# Migrant Worker Inter-State Benefit Portability and Document Recovery (#6943)

Route: `/learn/migrant-worker-inter-state-benefit-portability-document-recovery` (auto-discovered via `src/learn/routes/migrant-worker-inter-state-benefit-portability-document-recovery.js` — zero edits to shared routing, navigation, locale, or backend files).

## Scope & Non-Determination Boundary
This module is an **independent information and navigation aid only**. Civic Help Setu does **not** deliver, process, recover, transfer, verify, or approve government benefits, identity documents, or registrations. It is **not** a government service, portal integration, legal determination engine, emergency dispatch system, or guarantee of benefit continuity or document issuance.

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Models **central** (MoLE/e-Shram, DFPD/ONORC/NFSA, EPFO, ESIC, NHA/PM-JAY, UIDAI, MeitY/DigiLocker, ECI, MoRTH/Parivahan, ORGI/CRS, CPGRAMS, NALSA), **state** (origin & destination state pairs covering Maharashtra, Delhi, Uttar Pradesh, Bihar, Odisha, West Bengal, Karnataka, Tamil Nadu, Gujarat, Jharkhand, Rajasthan, Telangana, plus an explicit unmapped State/UT fallback), **district** (District Labour Office/ALC, District Supply Office/DSO, District Legal Services Authority/DLSA, Aadhaar Seva Kendra, District e-District/Registrar), and **local-body** (Fair Price Shop/FPS, Common Service Centre/CSC, ULB Ward Facilitation Centre, Gram Panchayat Secretary, Panchayat/Ward Registrar) authorities, benefit portability pathways, document recovery playbooks, process stages, status code explanations, escalation ladder, and vetted HTTPS official source records.
2. **Validation & Privacy (`schema.js`, `privacy.js`):** Reuses shared helpers from `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Enforces strict calendar-valid ISO dates, HTTPS-only official URLs (`.gov.in`, `.nic.in`, and the verified statutory hosts `mahabocw.in`, `upbocw.in`, and `foododisha.in`), disallowed upload/credential key stripping, and redaction of Aadhaar, PAN, EPIC/Passport, phone, email, OTP/PIN/CVV, secrets/tokens, bank accounts, IFSC, UPI, card numbers, e-Shram/UAN/BOCW/ESIC/ration card IDs, claim/FIR/GDR/grievance references, coordinates, and labeled personal names.
3. **Pure Workflow Engine (`engine.js`):** Resolves origin vs. destination jurisdiction guidance, distinguishes **portable without re-registration**, **requires address/KYC update**, **requires destination re-registration**, **origin-only / no automatic transfer**, and **unmapped / human verification required**. Automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`. Generates tailored document-preparation and recovery checklists, process stages and status explanations, safe escalation options (including emergency `112` / `108` and anti-fraud `1930` / `cybercrime.gov.in`), redacted `.txt`/`.json` local exports, and validated unsent correction-report drafts.
4. **Consent-Gated Local Storage (`storage.js`):** Writes **zero** data to `localStorage` unless the user explicitly enables consent. Falls back safely to in-memory state when `localStorage` is unavailable or throws, redacts sensitive fields before persisting, validates restored snapshots, and immediately deletes saved data on one-click clear or consent withdrawal.
5. **Accessible UI (`MigrantBenefitPortabilityRecoveryGuide.jsx`, `GuidePanels.jsx`, `workspace.css`):** Uses `StandardPageHeader` (single `<h1>`), `AsyncStateContainer` (`loading`, `empty`, `error` with retry), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` detection, responsive `>=44px` controls, English/Hindi copy (`translations.js`), and inline official source freshness badges at the point of use.
6. **Zero Data Transmission:** Nothing leaves the browser. No file uploads, biometrics, cookies, analytics events, or backend API requests occur. External official links open directly in a new tab with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS official `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` source older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) to `[OUTDATED]`.
3. **Transparent Degraded Data States:**
   - **`conflicting` (`[CONFLICT]`):** Published rules or operational instructions differ across portals (e.g., inter-state BOCW handover vs. fresh registration wording, or biometric vs. OTP exception notices across state PDS circulars).
   - **`incomplete` (`[INCOMPLETE]`):** Partially verified rules where fee schedules, local counter hours, or legacy record digitization rules are not yet confirmed (e.g., Jharkhand Shramadhan/Aahar and offline district birth/death record offices).
   - **`unavailable` (`[UNAVAILABLE]`):** Unmapped States/UTs and unverified local-body office timings.
   - **`outdated` (`[OUTDATED]`):** Verified snapshots older than 180 days (e.g., historical rule snapshots dated before `2026-07-01`).
   - Non-official walkthrough examples are explicitly marked `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live official HTTPS portal and latest circular/notification, update `lastVerifiedAt`, `ruleVersion`, and `publishedAt`/`effectiveDate` (keep `null` when unknown — never fabricate dates), then re-run Vitest, ESLint, Security ESLint, and Vite build checks.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Choose an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter the affected geography, optional official HTTPS URL, and a summary (`>=15` characters, zero personal data).
3. `buildCorrectionReportDraft()` validates inputs, **blocks sensitive strings without echoing them**, and outputs an unsent **local JSON draft**.
4. Submit verified corrections via a GitHub issue or pull request updating `src/features/migrantBenefitPortabilityRecovery/catalog.js`.

## Privacy Guarantees
- Zero file uploads, scanned IDs, or biometric captures anywhere in the flow.
- Zero server transmission, cookies, analytics, or live government portal integration.
- Explicit consent-gated browser-only persistence with pre-save redaction and one-click clear/withdrawal.
- Urgent safety, violence, medical, or lost-child situations route immediately to official emergency helplines (`112` / `108` / `1098`), and unlawful middleman fees, document withholding, or cyber fraud route to official Vigilance / Labour Enforcement / Cybercrime (`1930` / `cybercrime.gov.in`) channels.

## Verification Commands
```bash
npx vitest run src/features/migrantBenefitPortabilityRecovery src/learn/LearnRoutes.test.jsx
npx eslint src/features/migrantBenefitPortabilityRecovery src/learn/routes/migrant-worker-inter-state-benefit-portability-document-recovery.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/migrantBenefitPortabilityRecovery src/learn/routes/migrant-worker-inter-state-benefit-portability-document-recovery.js
npm run build
```
