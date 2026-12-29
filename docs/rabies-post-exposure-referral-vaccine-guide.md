# Rabies Post-Exposure Public Health Referral and Vaccine Availability Guide (`#7329`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/rabies-post-exposure-referral-vaccine-guide`
  - Registry file: [`src/learn/routes/rabies-post-exposure-referral-vaccine-guide.js`](../src/learn/routes/rabies-post-exposure-referral-vaccine-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` without modifying shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), keeping the PR conflict-free.
- **Companion workspaces (not modified, no duplication):**
  - `/animal-bite-official-care-locator` — incident chronology and municipal referral records
  - `/stray-animal-workspace` — ABC Rules 2023 compliance auditor and municipal requisition templates
- **Feature directory:** [`src/features/rabiesPostExposureGuide/`](../src/features/rabiesPostExposureGuide/)
  - `catalog.js` — Jurisdiction profiles (All India/Central, Maharashtra, Karnataka, Tamil Nadu, Odisha, West Bengal, NCT of Delhi `[OUTDATED]`, Uttar Pradesh `[CONFLICT]`, Other State/UT `[INCOMPLETE]`), four authority/facility tiers, four care pathways, educational WHO/NRCP exposure context references, facility discovery tiers (explicitly flagged no live stock API), urgent first-response steps, adaptive document checklist, non-binding regimen references, escalation ladder, correction types, glossary, and verified HTTPS `.gov.in` / `.nic.in` sources plus one `illustrative_demo` scenario.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, `stripUrlForSharing` (`src/utils/dataMinimization.js`), `safeHttpUrl`, and `sanitizePlainText` (`src/utils/safeContent.js`). Strips disallowed upload keys and redacts Aadhaar, ABHA, PAN, phone, email, OTP/PIN/passwords, bank/IFSC/UPI/card details, medical/OPD/UHID/MLC IDs, and labeled patient/doctor/guardian names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, catalog source records, and correction reports.
  - `engine.js` — Pure deterministic workflow engine: 180-day freshness auto-promotion, jurisdiction-aware routing, clinical boundary enforcement, adaptive checklists, non-binding follow-up date prompts, facility/source filtering, source health summary, redacted `.txt`/`.json` export builders, and local correction report draft generation.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_rabies_post_exposure_guide_v1`) with zero writes before explicit opt-in, automatic pre-save redaction, full purge on withdrawal, and safe in-memory fallback.
  - `GuidePanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `UrgentStepsPanel`, `FacilityDiscoveryPanel`, `DocumentPrepPanel`, `FollowUpPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `RabiesPostExposureGuide.jsx` — Main responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` support.

## Assumptions & Explicit Boundaries
- **Independent informational platform:** Civic Help Setu is not a government authority, hospital, clinician, or emergency dispatch service, and does not guarantee treatment availability or outcomes.
- **No clinical diagnosis or prescription:** Exposure context options (`Category I–III`, `Unsure`) are educational references only. Only a licensed clinician determines bite category, tetanus need, ARV schedule, and RIG indication.
- **No live vaccine stock API:** DVDMS is an internal government supply portal; this guide has **no live ARV/RIG stock integration**. All facility tiers display `[LIVE STOCK UNAVAILABLE]`.
- **No fabricated values:** No State-specific fees, restocking SLAs, local clinic phone numbers, or live OPD schedules are invented. Unmapped States/UTs are marked `[INCOMPLETE]`, differing district notices are marked `[CONFLICT]`, and sources verified >180 days ago are automatically promoted to `[OUTDATED]`.
- **No file uploads or personal data transmission:** Everything runs client-side. Notes and exports are redacted locally.

## Source Maintenance & Update Process
1. Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-29`) to `[OUTDATED]`.
3. To update a source:
   - Verify the live HTTPS `.gov.in` / `.nic.in` portal URL and latest State/NRCP notice.
   - Update `ruleVersion`, `lastVerifiedAt`, and `freshnessState` (and limitation note if needed) in `src/features/rabiesPostExposureGuide/catalog.js`.
   - Re-run tests, lint, security lint, and build below before opening a PR.
4. Synthetic training scenarios must always carry `dataKind: 'illustrative_demo'` and never name real clinics or fabricate stock-out events.

## Official Sources Referenced
- `https://ncdc.mohfw.gov.in/` — NCDC / National Rabies Control Programme (NRCP)
- `https://mohfw.gov.in/` — Ministry of Health and Family Welfare (MoHFW)
- `https://112.gov.in/` — Emergency Response Support System (ERSS — 112)
- `https://ors.gov.in/` — Online Registration System (ORS) Public Hospital Directory
- `https://nhm.gov.in/` — National Health Mission (NHM) `[OUTDATED >180d]`
- `https://dvdms.mohfw.gov.in/` — DVDMS `[UNAVAILABLE for live public stock]`
- `https://idsp.mohfw.gov.in/` — Integrated Disease Surveillance Programme (IDSP)
- `https://meraaspataal.mohfw.gov.in/` — Mera Aspataal Patient Feedback Portal
- `https://pgportal.gov.in/` — CPGRAMS (Union scope caveat)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India State/UT Directory
- `https://arogya.maharashtra.gov.in/` — Maharashtra Public Health Department
- `https://nhm.maharashtra.gov.in/en/grievance-redressal/` — NHM Maharashtra Grievance Redressal
- `https://arogya.karnataka.gov.in/` — Karnataka Health & Family Welfare
- `https://tnhealth.tn.gov.in/` — Tamil Nadu Health & Family Welfare
- `https://health.odisha.gov.in/` — Odisha Health & Family Welfare
- `https://www.wbhealth.gov.in/` — West Bengal Health & Family Welfare
- `https://health.delhi.gov.in/` — Delhi Health & Family Welfare `[OUTDATED >180d]`
- `https://uphealth.up.gov.in/` — Uttar Pradesh Medical Health & Family Welfare `[CONFLICT]`

## Verification Commands
```bash
npx vitest run src/features/rabiesPostExposureGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/rabiesPostExposureGuide src/learn/routes/rabies-post-exposure-referral-vaccine-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/rabiesPostExposureGuide src/learn/routes/rabies-post-exposure-referral-vaccine-guide.js
npm run contracts:check -- --base main
npm run build
```
