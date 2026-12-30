# Public Distribution System Portability and Ration Entitlement Dispute Assistant (`#6914`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/pds-portability-ration-dispute-assistant-6914`
  - Registry file: [`src/learn/routes/pds-portability-ration-dispute-assistant-6914.js`](../src/learn/routes/pds-portability-ration-dispute-assistant-6914.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx`, leaving `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, and existing PDS modules untouched.
- **Feature directory:** [`src/features/pdsPortabilityDisputeAssistant6914/`](../src/features/pdsPortabilityDisputeAssistant6914/)
  - `schema.js` — Strict runtime validators for ISO calendar dates (leap-year aware), source records, workflow inputs, NFSA entitlement checks, local follow-up logs, and correction drafts.
  - `privacy.js` — Reuses [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js) and [`src/utils/safeContent.js`](../src/utils/safeContent.js) plus PDS-specific redaction (ration card numbers, FPS dealer IDs, OTPs/PINs, ONORC/PDS/DGRO/SFC/RTI/CPGRAMS reference IDs, IFSC, UPI, bank accounts, house/flat addresses, labeled names, and long numeric IDs), HTTPS-only query-stripped URL validation, and CSV formula-injection neutralization.
  - `catalog.js` — Versioned catalog (`ruleVersion: '2026.12.1'`) covering Central/Union, State/UT (8 profiled states/UTs + `other_state_ut` fallback), District, and Local Body (`urban_ulb`, `rural_panchayat`, `unknown_local_body`) variations, 8 dispute scenarios, 8 process stages, 5-tier escalation ladder, 12-term glossary, and transparent edge-case records.
  - `engine.js` — Pure functions for deterministic freshness evaluation (`verified`, `stale`, `conflicting`, `incomplete`, `unavailable`, `superseded`, `out_of_scope`), 4-tier routing, central NFSA baseline safeguards, redacted draft generation, formula-safe CSV/JSON exports, and sanitized correction report previews.
  - `storage.js` — Opt-in consent-gated `localStorage` (`chs_pds_portability_dispute_assistant_6914_v1`, default `consentToLocalSave: false`) with pre-save redaction, residual sensitive-data screening, corrupt-JSON recovery, SSR-safe memory fallback, and one-click clear/withdrawal.
  - `AssistantPanels.jsx` — Accessible panels with point-of-use `SourceMetadataCard` displaying issuing authority, safe HTTPS source URL, last-verified date, geography, rule version, and non-color-only freshness status.
  - `PdsPortabilityDisputeAssistant6914.jsx` — Main responsive, keyboard-accessible page (`ArrowLeft`/`ArrowRight`/`Home`/`End` tabs, skip link, offline detection, inline validation, loading/empty/error states via `StandardPageHeader` and `AsyncStatePanel`).
  - `workspace.css` — Mobile-first styles with 44px minimum touch targets, `:focus-visible`, `prefers-reduced-motion`, `forced-colors`, and `@media print`.

## Data Flow

```mermaid
flowchart LR
  Input["User workflow inputs (no IDs required)"] --> Validate["schema.js validators"]
  Validate --> Privacy["privacy.js redaction & HTTPS checks"]
  Catalog["catalog.js (static versioned official refs & edge cases)"] --> Engine["engine.js (pure routing & freshness check)"]
  Validate --> Engine
  Engine --> UI["PdsPortabilityDisputeAssistant6914 + AssistantPanels"]
  Privacy --> Draft["Local redacted draft / CSV / JSON / print"]
  Privacy --> Correction["Sanitized correction markdown preview"]
  Privacy --> Storage["storage.js (opt-in localStorage only when consent=true)"]
  UI --> Boundary["No government submission / no live API / no public posting"]
```

- **Local-only execution:** All validation, freshness evaluation, redaction, and draft generation happen inside the browser.
- **No government submission:** Civic Help Setu never submits complaints, verifies live ration cards, issues legal determinations, or guarantees outcomes.
- **Consent-gated storage:** `consentToLocalSave` defaults to `false`. Enabling it writes only redacted fields locally. Disabling it or clicking **Clear saved data & reset** immediately deletes the stored key.

## Source Maintenance & Freshness Policy
Every source record in `catalog.js` declares:
- `issuingAuthority`
- `sourceUrl` (HTTPS only, query/fragment stripped; `null` when unavailable)
- `lastVerifiedDate` (`YYYY-MM-DD`, or `null` when unverified)
- `applicableGeography`
- `ruleVersion`
- `freshnessWindowDays` (`30` days for operational ePoS/IM-PDS portals, `60` days for grievance/helpline directories and local notices, `90` days for state portals & DFPD/UIDAI, `180` days for statutory portals)
- `dataStatus` (`verified`, `stale`, `conflicting`, `incomplete`, `unavailable`, `superseded`, or `out_of_scope`)

### Transparent Edge-Case Records
- `src-state-up` (`lastVerifiedDate: '2026-04-15'`) — demonstrates deterministic age-based `stale` detection.
- `src-nfsa-helplines` — flagged `conflicting` (`14445` vs `1967` state/telecom routing differences).
- `src-state-ka` — flagged `conflicting` due to changing state top-up/DBT cash-in-lieu orders.
- `src-local-vigilance-notice` — flagged `incomplete` (physical ward/panchayat noticeboards vary nationwide).
- `src-district-dgro-unindexed` — flagged `unavailable` (individual officer names/phones/addresses intentionally unindexed).
- `src-superseded-manual-transfer` — flagged `superseded` (points to `src-impds` for ONORC inter-state lifting).
- `src-nch-out-of-scope` — flagged `out_of_scope` for statutory NFSA ration denials.

### Maintenance Steps
1. Re-verify official HTTPS links and state orders within each source's `freshnessWindowDays`.
2. Update `lastVerifiedDate`, `dataStatus`, `ruleVersion`, and `GUIDE_META.lastReviewedDate` / `GUIDE_META.ruleVersion` only after inspecting the official source.
3. Preserve caveats when guidance conflicts, expires, or is unavailable; never fabricate officer phones, street addresses, fees, or SLAs.
4. Re-run tests, lint, security lint, and production build after catalog edits.

## Correction Reporting
Use **Tab 6 (`6. Report Gap`)**:
1. Select the issue type, affected catalog source ID, geography, observed date, optional HTTPS URL, and non-sensitive description (15+ characters).
2. Generate the sanitized Markdown preview; non-HTTPS URLs are rejected and personal identifiers are auto-redacted.
3. Manually review the preview before copying it into a maintainer issue or PR.

## Scope & Limitations
- Information and navigation aid only — not a government service, legal determination, emergency dispatch system, or guarantee of entitlement/outcome.
- Central NFSA baseline checker refuses to guess quotas for `state_non_nfsa` or `unknown_card` categories and explicitly excludes state top-ups/DBT cash-in-lieu.

## Verification Commands
```bash
npx vitest run src/features/pdsPortabilityDisputeAssistant6914 src/learn/LearnRoutes.test.jsx
npx eslint src/features/pdsPortabilityDisputeAssistant6914 src/learn/routes/pds-portability-ration-dispute-assistant-6914.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pdsPortabilityDisputeAssistant6914 src/learn/routes/pds-portability-ration-dispute-assistant-6914.js
npm run build
```
