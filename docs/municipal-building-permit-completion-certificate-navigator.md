# Municipal Building Permit and Completion Certificate Navigator (#7278)

## Overview
An independent, responsive, WCAG-accessible citizen guide mounted at `/learn/municipal-building-permit-completion-certificate-navigator` (auto-discovered via `src/learn/routes/municipal-building-permit-completion-certificate-navigator.js`, requiring zero edits to `src/App.jsx` or any shared registry).

It walks citizens through:
1. **Local-body variations & terminology** across 13 Indian jurisdiction profiles (MCD, DDA, NDMC, BMC/MCGM AutoDCR, Maharashtra BPMS/MahaVastu, TG-bPASS/GHMC, transitional Bengaluru BBMP → Greater Bengaluru Authority, Kerala K-SMART, Tamil Nadu OnlinePPA/CMDA, Gujarat eNagar/AMC, Kolkata KMC, Cantonment Boards via eChhawani, and an explicitly `missing` Gram Panchayat/unlisted-state pathway).
2. **Stage dependencies** from jurisdiction/land-use check through professional design, submission/fee payment, scrutiny remarks, conditional revised drawings, sanction/commencement/plinth notice, stage inspections, and completion/occupancy/BUP certificates.
3. **Scrutiny remark decoder** identifying likely revised-drawing triggers, responsible professionals, PII redaction, and risky "deemed/guaranteed approval" wording.
4. **Inspection scheduling & professional certifications** separating plinth, completion, and occupancy checklists and verifying COA/structural/planner/fire consultant requirements.
5. **Official fee sources & 4-level escalation ladder** with zero invented rupee amounts and transparent missing/unavailable notes.
6. **Official source registry & local draft updater** surfacing `verified`, `aging`, `stale`, `expired`, `missing`, `conflicting`, and `unavailable` states.
7. **Consent-gated local preparation notes & safe exports** (JSON, TXT, CSV with `CWE-1236` formula-injection neutralization).

## Files Added (15 standalone files, zero shared-file edits)
- `src/learn/routes/municipal-building-permit-completion-certificate-navigator.js`
- `src/features/municipalBuildingPermitNavigator/`
  - `privacy.js` — allowlisted official `.gov.in`/`.nic.in` host checks, PII/secret/reference redaction reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, upload-key stripping, risky-promise detector, CSV formula-injection neutralization.
  - `schema.js` — strict ISO calendar date validation, official HTTPS URL validator (blocks HTTP, credentials, query strings, fragments, non-allowlisted hosts), source record validator, local note validator, and source-update draft validator.
  - `catalog.js` — 33 source entries (including real `conflicting`, `aging`, `stale`, `expired`, `missing`, and `unavailable` states), 13 jurisdiction profiles, 5 building categories, 4 application pathways, 4 special overlays, 8 stage definitions, professional certification matrix, fee categories (no invented amounts), scrutiny remark catalog, inspection checklist, 4-level escalation ladder, glossary, and 4 `illustrative_demo` scenarios.
  - `engine.js` — pure workflow resolution, freshness evaluation, stage dependency checks, scrutiny decoding, inspection checklist tailoring, source filtering, unsent draft generation, and safe JSON/CSV/TXT export builder.
  - `storage.js` — opt-in consent-gated `localStorage` (`chs_municipal_building_permit_navigator_v1`) with pre-save redaction, corruption recovery, memory fallback, and one-click purge.
  - `translations.js` — English (`en`) and Hindi (`hi`) interface copy.
  - `NavigatorPanels.jsx` — accessible modular UI panels.
  - `MunicipalBuildingPermitNavigator.jsx` — main page reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — mobile-first responsive CSS (`mbpn-` prefix), high-contrast focus rings, ≥44px targets, `prefers-reduced-motion`, and `@media print`.
  - `engine.test.js`, `privacyAndSchema.test.js`, `MunicipalBuildingPermitNavigator.test.jsx`, `MunicipalBuildingPermitNavigator.ssr.test.jsx`
- `docs/municipal-building-permit-completion-certificate-navigator.md`

## Assumptions & Safeguards
- **Informational only**: Civic Help Setu has no government affiliation, cannot submit applications, cannot fetch live portal status or sanction plans, cannot guarantee outcomes, and never declares a building compliant or safe.
- **Acronym ambiguity handled explicitly**: Mumbai uses "CC" for Commencement Certificate (not Completion Certificate); Gujarat uses "Building Use Permission (BUP)" for occupancy. The UI always reminds users to read the operative heading on the signed certificate.
- **No invented fees or SLAs**: Every rupee fee field is `null` (`missing`) with official demand-note guidance. Timelines are never hardcoded as deemed approvals.
- **No sensitive data collection**: No file uploads are accepted. Local notes require explicit opt-in consent, reject emails/10+ digit numbers in reference aliases, and redact Aadhaar, PAN, phones, UPI, IFSC, cards, OTPs, permit IDs, plot IDs, and labeled names before persistence or export.
- **Honest data-freshness thresholds** (relative to `2026-12-29`):
  - `<= 90 days`: `verified`
  - `91–180 days`: `aging`
  - `181–365 days`: `stale`
  - `> 365 days`: `expired`
  - Explicit transitional governance conflict or future verification date: `conflicting`
  - Blank/invalid/unallowlisted URL or invalid date: `missing`
  - No live municipal API integration: `unavailable`
- **Real catalog edge cases**:
  - Bengaluru (`bpas.bbmp.gov.in`) is flagged `conflicting` due to transitional BBMP → Greater Bengaluru Authority (GBA) naming.
  - MoHUA MBBL 2016 (`2026-04-10`) is flagged `stale`; BIS NBC 2016 (`2025-11-15`) is flagged `expired`; UP Jansunwai (`2026-08-20`) is flagged `aging`.
  - Gram Panchayat portal and Airport/Aviation NOC are flagged `missing` (no invented URLs).
  - Live application/fee API is flagged `unavailable`.

## Official Source Data-Update Process
1. Open the **5. Sources & Freshness** tab and use the **Propose a source update (local unsent draft)** form to validate authority, jurisdiction, title, allowlisted HTTPS URL, rule version, and verification date (`YYYY-MM-DD`, not in the future).
2. Confirm the live official portal page over HTTPS and verify whether local bye-laws, fees, or transitional authority names changed.
3. Update `src/features/municipalBuildingPermitNavigator/catalog.js` (and `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only if a new official `.gov.in` / `.nic.in` host is verified).
4. Bump `ruleVersion`, record the real `lastVerifiedDate`, and re-run verification commands below before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/municipalBuildingPermitNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalBuildingPermitNavigator src/learn/routes/municipal-building-permit-completion-certificate-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalBuildingPermitNavigator src/learn/routes/municipal-building-permit-completion-certificate-navigator.js
npm run build
```
