# Consumer Commission E-Filing and Case Progress Guide (`#7310`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/consumer-commission-efiling-case-progress-guide`
  - Registry file: [`src/learn/routes/consumer-commission-efiling-case-progress-guide.js`](../src/learn/routes/consumer-commission-efiling-case-progress-guide.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` without editing `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`, keeping the PR conflict-free and leaving existing consumer guides (`#5553` `/learn/district-consumer-commission-case-status` and `/learn/consumer-complaint-evidence-preparation`) untouched.
- **Feature directory:** [`src/features/consumerCommissionEFilingGuide/`](../src/features/consumerCommissionEFilingGuide/)
  - `catalog.js` — Consumer Protection Act, 2019 statutory references, 2021 Jurisdiction Rules (₹50L / ₹2Cr thresholds + Section 47/58 unfair contract ₹10Cr exception), 2020 Rule 7 complaint filing fee slabs (Nil through ₹7,500), Section 34(2) territorial bases, eight jurisdiction profiles (`IN`, `MH`, `DL`, `KA`, `TN`, `GA` `[OUTDATED]`, `UP` `[CONFLICT]`, `OTHER` `[INCOMPLETE]`), verified HTTPS `.gov.in` / `.nic.in` official sources, `illustrative_demo` unavailable record, adaptive evidence checklists, e-Jagriti filing steps, 8-stage case-progress decoder, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Drops disallowed upload keys and redacts personal identifiers, financial strings, secrets, and case/docket references.
  - `schema.js` — Strict validators for ISO dates, non-negative rupee amounts (up to 2 decimal places), HTTPS `.gov.in` / `.nic.in` official URLs, source records, jurisdiction/fee inputs, statutory timeline inputs, and correction reports.
  - `engine.js` — Pure deterministic functions for 180-day source freshness checks, Rule 7 fee computation, 2021 pecuniary tier routing (including unfair-contract exception), UTC-safe statutory deadline math (Section 69 limitation, Section 38(3)(a) 21-day notice & 30+15 written version, Section 38(7) 3/5-month disposal target, Sections 41/51/67 appeals), source filtering/health summaries, redacted `.txt`/`.json` exports, and local unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` draft persistence (`chs_consumer_commission_efiling_guide_v1`) with zero writes before explicit opt-in, pre-save redaction, one-click withdrawal purge, and in-memory fallback.
  - `GuidePanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `FeeScheduleTable`, `EvidenceChecklistPanel`, `EFilingStepsPanel`, `TimelinesPanel`, `CaseProgressPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `ConsumerCommissionEFilingGuide.jsx` — Main responsive, keyboard-accessible workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` rules.

## Assumptions & Explicit Non-Claims
- **Consideration paid drives jurisdiction & fees:** Per the 2021 Jurisdiction Rules and Rule 7 (2020 Rules), both pecuniary jurisdiction and filing fees depend on the **actual consideration paid**, NOT the compensation claimed.
- **No invented local registry fees:** Central Rule 7 covers the complaint filing fee only. Certified-copy, postal, photocopying, notarization, and bench-specific physical-copy rules vary locally and are marked `[INCOMPLETE]` until verified with the filing registry.
- **No live integration:** This guide does NOT submit complaints, process payments, check live case status, fetch cause lists, or imply government affiliation with DoCA, e-Jagriti, NCDRC, or any State/District Commission.
- **Independent resource & non-binding dates:** Timeline estimates are educational only (e.g., certified-copy exclusions and condonation of delay depend on official rules and Commission discretion). Outcomes cannot be guaranteed.
- **NCH 1915 does not pause limitation:** Registering a pre-litigation ticket on `consumerhelpline.gov.in` helps document prior effort, but does not stop the 2-year Section 69 clock.

## Source Maintenance & Update Process
1. **Required fields:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` (`id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, `lastVerifiedAt` ISO date, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind`).
2. **Freshness threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from the reference date to `[OUTDATED]`.
3. **Handling missing, conflicting, expired, or unavailable information:**
   - Outdated transition references (>180 days) → `[OUTDATED]`.
   - Conflicting circulars (e.g., legacy DD/e-Daakhil vs. e-Jagriti instructions) → `[CONFLICT]`; never average or guess.
   - Missing local/registry fees or bench hours → `[INCOMPLETE]`; direct users to verify with the registry.
   - Unreachable feeds → `[UNAVAILABLE]`; never display fabricated live hearing dates.
   - Illustrative sample records → `dataKind: 'illustrative_demo'` (`[ILLUSTRATIVE]`).
4. **Correction workflow:** Users can generate a local, unsent JSON correction draft in tab **7. Report Correction** (PII is blocked before draft generation) and open a GitHub issue or PR updating `src/features/consumerCommissionEFilingGuide/catalog.js`.
5. **Updating verified sources:** Check the live HTTPS `.gov.in` / `.nic.in` source, update `ruleVersion` and `lastVerifiedAt`, and re-run the verification commands below.

## Privacy Guarantees
- Zero file uploads (disallowed keys stripped by `DISALLOWED_UPLOAD_KEYS`).
- Zero network transmission or server logging; all calculations run client-side.
- Consent-gated `localStorage` with automatic pre-save redaction and one-click withdrawal purge.

## Verification Commands
```bash
npx vitest run src/features/consumerCommissionEFilingGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/consumerCommissionEFilingGuide src/learn/routes/consumer-commission-efiling-case-progress-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/consumerCommissionEFilingGuide src/learn/routes/consumer-commission-efiling-case-progress-guide.js
npm run build
```
