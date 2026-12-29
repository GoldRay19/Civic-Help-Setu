# Municipal Animal Birth Control Programme Transparency Navigator (`#7328`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/municipal-animal-birth-control-transparency-navigator`
  - Registry file: [`src/learn/routes/municipal-animal-birth-control-transparency-navigator.js`](../src/learn/routes/municipal-animal-birth-control-transparency-navigator.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` with **zero edits** to shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), keeping the PR conflict-free.
- **Feature directory:** [`src/features/municipalAbcTransparencyNavigator/`](../src/features/municipalAbcTransparencyNavigator/)
  - `catalog.js` — Statutory framework catalog referencing the Prevention of Cruelty to Animals Act, 1960 and Animal Birth Control Rules, 2023 (notified 10 March 2023): four authority tiers (`central`, `state`, `district`, `local_body`), four citizen pathways (`verify_authorised_programme`, `report_service_gap`, `sterilisation_vaccination_oversight`, `rwa_community_coordination`), concern categories with urgent safety redirects, jurisdiction profiles (Central/AWBI, Maharashtra, Karnataka, Tamil Nadu, Kerala, NCT of Delhi `[OUTDATED]`, Uttar Pradesh `[CONFLICT]`, Other State/UT `[INCOMPLETE]`), verified HTTPS `.gov.in` / `.nic.in` sources, clearly tagged `illustrative_demo` edge-case entries (`[UNAVAILABLE]`, `[CONFLICT]`), adaptive evidence checklists, oversight stages, status decoder, safe escalation ladder, correction issue types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Strips disallowed upload/location keys, detects/redacts personal identifiers, phone/email, Aadhaar/PAN, OTP/PIN, bank/IFSC/UPI/card details, grievance references, and GPS coordinates, and escapes spreadsheet formula prefixes.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source records, and local correction reports.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, four-tier routing, urgent safety redirects, adaptive evidence checklists, non-binding follow-up milestones (+7/+15/+30 days), source filtering & health summary, redacted `.txt`/`.json` exports, and local unsent correction draft generation.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_municipal_abc_transparency_navigator_v1`) with zero writes before explicit opt-in, automatic pre-save redaction, full purge on withdrawal, and in-memory fallback.
  - `NavigatorPanels.jsx` — Accessible modular panels (`StatusBadge`, `ExternalOfficialLink`, `ProvenanceBox`, `EvidenceChecklistPanel`, `OversightStagesPanel`, `FollowUpAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `MunicipalAbcTransparencyNavigator.jsx` — Responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `>=44px` touch targets, `prefers-reduced-motion`, and `@media print` styling.

## Assumptions & Scope Limits
- **Static official-source baseline:** There is **no live municipal API integration**. Active ABC centres, tender work orders, AWBI Project Recognition validity, and ward schedules must be confirmed directly on the linked official `.gov.in` / `.nic.in` portals.
- **No fabricated values:** Where local municipal fees, SLAs, helplines, or schedules vary or are not loaded, the navigator explicitly states that they are unconfirmed or marks them `[INCOMPLETE]`, `[OUTDATED]`, `[CONFLICT]`, or `[UNAVAILABLE]`.
- **Safety boundary:** Never directs untrained citizens to catch, restrain, relocate, medicate, or treat animals. Human safety emergencies route to `112`; bites/scratches route immediately to clinical medical care (separate from ABC compliance reporting).
- **Independent platform:** Civic Help Setu is not affiliated with AWBI, DAHD, or any municipality and does not guarantee outcomes.

## Source Maintenance & Update Process
1. Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`.
3. Never silently pick one conflicting state vs. municipal notice — keep `[CONFLICT]` active until written clarification is verified.
4. Keep `illustrative_demo` edge-case records explicitly tagged so they are never mistaken for live government records.
5. To update: verify the live HTTPS `.gov.in` / `.nic.in` portal, update `lastVerifiedAt` and `ruleVersion` in `catalog.js`, and re-run all verification commands below.

## Privacy Guarantees
- **No file uploads or GPS collection.**
- **Zero network transmission** of notes, checklists, filing dates, or correction drafts.
- **Consent-gated storage:** Zero `localStorage` writes prior to explicit opt-in; one-click withdrawal purges stored data.
- **Auto-redaction** on save and `.txt`/`.json` export; non-echoing validation errors for sensitive data in correction reports.

## Official Sources Reviewed (`2026-12-29`)
- `https://awbi.gov.in/` — Animal Welfare Board of India (AWBI)
- `https://dahd.nic.in/` — Department of Animal Husbandry and Dairying (DAHD)
- `https://www.indiacode.nic.in/` — India Code (PCA Act, 1960 & ABC Rules, 2023)
- `https://mohua.gov.in/` — Ministry of Housing and Urban Affairs (MoHUA)
- `https://pgportal.gov.in/` — CPGRAMS (Central Government matters only)
- `https://services.india.gov.in/` — National Government Services Portal
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India State/UT Directory
- `https://112.gov.in/` — Emergency Response Support System (112)
- `https://ncdc.mohfw.gov.in/` — NCDC National Rabies Control Programme reference
- `https://ahd.maharashtra.gov.in/` & `https://portal.mcgm.gov.in/` — Maharashtra & BMC
- `https://ahvs.kar.nic.in/` & `https://bbmp.gov.in/` — Karnataka & BBMP
- `https://tnawb.tn.gov.in/` — Tamil Nadu Animal Welfare Board (TNAWB)
- `https://lsgd.kerala.gov.in/` — Local Self Government Department, Kerala
- `https://mcdonline.nic.in/` & `https://development.delhi.gov.in/` — NCT of Delhi (flagged `[OUTDATED]` >180 days)
- `https://animalhusb.upsdc.gov.in/` — Uttar Pradesh Animal Husbandry Dept (flagged `[CONFLICT]`)

## Verification Commands
```bash
npx vitest run src/features/municipalAbcTransparencyNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalAbcTransparencyNavigator src/learn/routes/municipal-animal-birth-control-transparency-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalAbcTransparencyNavigator src/learn/routes/municipal-animal-birth-control-transparency-navigator.js
npm run build
```
