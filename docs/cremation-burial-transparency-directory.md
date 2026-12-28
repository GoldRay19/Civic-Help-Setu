# Cremation and Burial Ground Service Transparency Directory (`#7326`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/cremation-burial-transparency-directory`
  - Registry file: [`src/learn/routes/cremation-burial-transparency-directory.js`](../src/learn/routes/cremation-burial-transparency-directory.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` with **zero edits** to shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), preventing merge conflicts with concurrent PRs.
- **Feature module:** [`src/features/cremationBurialTransparencyDirectory/`](../src/features/cremationBurialTransparencyDirectory/)
  - `catalog.js` — Verified HTTPS `.gov.in` / `.nic.in` sources, 4 authority tiers (`facility_operator`, `local_body`, `state`, `central`), 6 local-body ownership categories (`municipal_corporation`, `municipality`, `gram_panchayat`, `cantonment_board`, `waqf_trust_community`, `ppp_or_joint_operator`), 6 service modes, 6 accessibility transparency flags, 6 complaint categories, 7 jurisdiction profiles (National Baseline, Delhi MCD, Bengaluru BBMP, Mumbai BMC, Chennai GCC `[CONFLICT]`, Uttar Pradesh `[OUTDATED]`, Rajasthan `[INCOMPLETE]`), curated reference directory entries (with explicit `official_reference` vs `illustrative_demo` tags and `liveStatusAvailable: false`), adaptive document/evidence checklist, correction types, and plain-language glossary.
  - `translations.js` — Complete English (`en`) and Hindi (`hi`) plain-language UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys (`file`, `photo`, `attachment`, `deathCertificate`, `aadhaarFile`, `dataUrl`, etc.) and redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN, IFSC/UPI/card/account numbers, coordinates, ticket/receipt/registration IDs, and labeled personal/deceased/informant/staff names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source catalog entries, facility directory entries, local follow-up log entries, and unsent correction report drafts.
  - `engine.js` — Pure deterministic functions for 180-day freshness promotion, source health audits, facility directory filtering, jurisdiction & local-body ownership-aware complaint routing (with cantonment, Waqf/trust split-responsibility, PPP operator, and rural Gram Panchayat warnings), adaptive evidence checklists, redacted `.txt`/`.json` exports, and unsent redacted correction drafts.
  - `storage.js` — Consent-gated `localStorage` persistence (`chs_cremation_burial_transparency_directory_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, one-click purge on withdrawal, and in-memory fallback when `localStorage` is unavailable.
  - `DirectoryPanels.jsx` — Modular accessible UI components (`StatusBadge`, `ProvenanceBox`, `FacilityCard`, `EscalationPanel`, `EvidenceChecklistPanel`, `SourcesPanel`, `CorrectionReportPanel`, `FollowUpHistoryPanel`, `GlossaryPanel`).
  - `CremationBurialTransparencyDirectory.jsx` — Responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `>=44px` touch targets, `prefers-reduced-motion`, and `@media print` styling.

## Assumptions & Scope Boundaries
1. **No live integration or slot availability:** Civic Help Setu is not connected to municipal booking portals, furnace telemetry, or queue systems. Every facility entry enforces `liveStatusAvailable: false` and warns users to confirm availability directly with the local body or facility office.
2. **No invented fees, deadlines, or deep links:** Exact cremation/burial fees, BPL exemption orders, and complaint SLAs vary by local body and active notification. Unverified or conflicting items are honestly surfaced as `[UNAVAILABLE]`, `[INCOMPLETE]`, `[CONFLICT]`, or `[OUTDATED]` with links to the verified HTTPS `.gov.in` / `.nic.in` portal.
3. **No file uploads or sensitive personal data:** Documents such as MCCD, police NOC, ID proofs, and receipts stay on the user's device. Disallowed upload keys are rejected and sensitive identifiers are automatically redacted before saving locally or generating correction drafts.
4. **Independent informational platform:** Not affiliated with any government ministry, municipal corporation, panchayat, cantonment board, or Waqf board; cannot submit complaints or corrections automatically or guarantee outcomes.

## Source Maintenance & Update Process
1. Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with an HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `jurisdiction`, `ruleVersion`, `freshnessState`, and `dataKind`.
2. Records marked `verified` with `lastVerifiedAt` older than **180 days** from `GUIDE_META.referenceDate` are automatically promoted to `[OUTDATED]` by `getEffectiveFreshnessState()`.
3. When re-verifying a portal or circular, update only the inspected entry's `lastVerifiedAt`, `ruleVersion`, and `freshnessState` — never bulk-bump verification dates.
4. Keep `FACILITY_DIRECTORY` entries tagged accurately (`official_reference` vs `illustrative_demo`), maintain `liveStatusAvailable: false` until an approved live integration exists, and re-run all verification checks below before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/cremationBurialTransparencyDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/cremationBurialTransparencyDirectory src/learn/routes/cremation-burial-transparency-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/cremationBurialTransparencyDirectory src/learn/routes/cremation-burial-transparency-directory.js
npm run build
```
