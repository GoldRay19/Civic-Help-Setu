# Public Toilet Maintenance Contract and Service Quality Complaint Tracker (`#7327`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-toilet-maintenance-contract-complaint-tracker`
  - Registry file: [`src/learn/routes/public-toilet-maintenance-contract-complaint-tracker.js`](../src/learn/routes/public-toilet-maintenance-contract-complaint-tracker.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` with **zero edits** to shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), preventing merge conflicts with concurrent PRs.
- **Feature module:** [`src/features/publicToiletContractTracker/`](../src/features/publicToiletContractTracker/)
  - `catalog.js` — Official HTTPS `.gov.in` / `.nic.in` sources, 4 authority tiers (`operator`, `city`, `state`, `central`), 6 complaint categories (unusable facility, water/sanitation gap, accessibility failure, unclear user charge, safety/lighting/staffing, contract SLA breach), 4 facility ownership contexts (`municipal_public`, `community_shared`, `ppp_contracted`, `transit_or_agency`), 9 jurisdiction profiles (National Baseline, Delhi MCD, New Delhi NDMC, Mumbai BMC, Bengaluru BBMP, Pune PMC, Hyderabad GHMC `[OUTDATED]`, Chennai GCC `[CONFLICT]`, Other City `[INCOMPLETE]`), contract disclosure checklist fields, adaptive evidence checklist, safe escalation ladder, correction types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys (`photo`, `file`, `attachment`, `dataUrl`, etc.) and redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN, bank/IFSC/UPI/card details, coordinates, live ticket/contract IDs, and labeled personal/caretaker names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source catalog entries, local follow-up entries, and unsent correction report drafts.
  - `engine.js` — Pure deterministic logic for 180-day freshness checks, jurisdiction & ownership-aware routing, agency-mismatch warnings, adaptive evidence checklists, contract disclosure gap summary, non-binding follow-up milestones, local history filtering, source filtering & health counts, redacted `.txt`/`.json` exports, and correction report draft generation.
  - `storage.js` — Consent-gated `localStorage` storage (`chs_public_toilet_contract_tracker_v1`) with zero writes before explicit opt-in, automatic pre-save redaction, one-click purge on withdrawal, and in-memory fallback.
  - `TrackerPanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `ContractDisclosurePanel`, `EvidenceChecklistPanel`, `FollowUpHistoryPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `PublicToiletContractTracker.jsx` — Main responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `>=44px` touch targets, `prefers-reduced-motion`, and `@media print` styling.

## Assumptions & Scope Boundaries
1. **No live backend integration:** Civic Help Setu does not connect to municipal 311 servers, contractor KPI feeds, or real-time toilet status APIs. Every follow-up entry is tagged `dataKind: 'user_local_note'` and `isOfficialLiveStatus: false`.
2. **No invented fees, tender IDs, or SLAs:** Approved user charges, contractor validity dates, and response SLAs vary by city and active contract. Unverified values are surfaced honestly as `[INCOMPLETE]`, `[CONFLICT]`, `[OUTDATED]`, or `[UNAVAILABLE]`.
3. **No file uploads or sensitive personal data:** Residents keep photos on their own devices, crop out bystanders/faces before submitting to official portals, and are blocked from embedding sensitive identifiers in follow-up entries or correction drafts.
4. **Independent informational platform:** Not affiliated with any government agency; cannot file official complaints or guarantee outcomes.

## Source Maintenance & Update Process
1. Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with an HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. Records marked `verified` with `lastVerifiedAt` older than **180 days** from `GUIDE_META.referenceDate` are automatically promoted to `[OUTDATED]`.
3. When verifying a city portal or circular, update only the verified record's `ruleVersion`, `lastVerifiedAt`, and `freshnessState` — never bulk-bump dates without inspection.
4. Re-run the test, lint, security lint, and build commands below before merging.

## Verification Commands
```bash
npx vitest run src/features/publicToiletContractTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicToiletContractTracker src/learn/routes/public-toilet-maintenance-contract-complaint-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicToiletContractTracker src/learn/routes/public-toilet-maintenance-contract-complaint-tracker.js
npm run build
```
