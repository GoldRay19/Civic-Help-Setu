# RTI Application Fee Exemption and First Appeal Preparation Assistant (`#7306`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/rti-application-fee-exemption-first-appeal-assistant`
  - Registry file: [`src/learn/routes/rti-application-fee-exemption-first-appeal-assistant.js`](../src/learn/routes/rti-application-fee-exemption-first-appeal-assistant.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` so shared hot files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*.json`) remain untouched.
- **Feature directory:** [`src/features/rtiFeeExemptionFirstAppeal/`](../src/features/rtiFeeExemptionFirstAppeal/)
  - `catalog.js` — Official statutory and portal sources (`.gov.in` / `.nic.in`), Central & State/UT jurisdiction profiles (including Central ₹10 vs Gujarat ₹20 variation, Karnataka online gateway surcharge conflict note, NCT of Delhi aged verification date >180 days, and generic `other_state_ut` fallback), authority tiers, checklists, First Appeal grounds, tracking stages, glossary, and 3 explicit `illustrative_edge_case` records (`conflicting`, `expired`, `unavailable`).
  - `schema.js` — Strict validators for ISO calendar dates (`YYYY-MM-DD`), official source records, fee inputs, tracking dates, and administrator maintenance updates.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for OTP/PIN, bank account/IFSC/UPI/card values, BPL/ration card IDs, live RTI/CIC/SIC reference numbers, addresses, and labeled names; HTTPS official-domain enforcement; disallowed upload guard; CSV formula-injection escaping.
  - `engine.js` — Pure deterministic logic for 180-day source freshness evaluation, jurisdiction routing (with Central override when a Central public authority is selected in any state), fee & BPL exemption calculation (never inventing unverified state copy/appeal fees), Central vs State rule comparison, 500-word guideline checker, non-binding RTI & First Appeal timeline calculation (5d Sec 6(3), 5d APIO, 48h life/liberty, 30d reply, Sec 7(6) free info, 30d First Appeal, 30–45d FAA disposal, delay condonation), redacted request/appeal drafts, local admin source maintenance preview, and safe JSON/CSV exports.
  - `storage.js` — Consent-gated `localStorage` persistence (`chs_rti_fee_exemption_first_appeal_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, one-click purge, and in-memory fallback.
  - `translations.js` — Bilingual (`en` / `hi`) plain-language UI copy.
  - `AssistantPanels.jsx` — Accessible panels (`StatusBadge`, `ProvenanceBar`, `RequestPrepPanel`, `FeeExemptionPanel`, `TrackingAppealPanel`, `SourcesPanel`, `AdminMaintenancePanel`, `GlossaryPanel`).
  - `RtiFeeExemptionFirstAppeal.jsx` — Responsive, keyboard- and screen-reader-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) with Citizen and Administrator modes.
  - `workspace.css` — Mobile-first styles, non-color-only badges, `:focus-visible`, ≥44px touch targets, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with DoPT, CIC, any State Information Commission, or any government body. Nothing entered here is submitted to any portal, and no outcome is guaranteed.
2. **No live portal integration:** All fees, deadlines, and links are static references with explicit `lastVerifiedDate` values. Live RTI filing status and checkout surcharges must be checked on the official government portal.
3. **No invented state fees:** State-specific photocopy, disk, inspection, postal threshold, word-limit, and First Appeal fee rules that were not directly verified are intentionally left `null` and displayed as *"Not verified — check official portal"*.
4. **Central rule override:** If the citizen selects a Central Government public authority while residing in a state/UT, Central RTI Rules, 2012 apply.
5. **Non-binding calendar estimates:** Deadlines are calendar-day estimates; postal transit, public holidays, APIO forwarding, and Section 6(3) transfer receipt dates can shift statutory windows.
6. **Administrator maintenance preview:** Edits in **Admin Source Maintenance** update only the local browser preview and generate a sanitized audit log JSON for review in a pull request; nothing writes to a backend database.
7. **Illustrative edge cases & stale marker:** Three `illustrative_edge_case` records (`src-edge-conflicting-gateway`, `src-edge-expired-circular`, `src-edge-unavailable-local-body`) demonstrate transparent conflict/expired/unavailable handling. `src-dl-rtionline` is dated `2026-04-15` (>180 days before `2026-12-29`) to demonstrate automatic stale-source warnings.

## Update & Maintenance Procedure
1. Review official `.gov.in` / `.nic.in` portals and Gazette notifications every **90–180 days**.
2. Use **Admin Source Maintenance** mode to validate replacement HTTPS `.gov.in` / `.nic.in` URLs, ISO verification dates, and concise non-PII notes, then export the sanitized audit log JSON.
3. Update `OFFICIAL_SOURCES`, `JURISDICTION_PROFILES`, and `GUIDE_META.ruleVersion` in `src/features/rtiFeeExemptionFirstAppeal/catalog.js` via a reviewed pull request.
4. If an official URL is broken, conflicting, or superseded, flag `freshnessState` as `'unavailable'`, `'conflicting'`, `'expired'`, or `'stale'` instead of deleting caveats or guessing values.
5. Re-run unit tests, component/SSR tests, lint, security lint, and production build.

## Official Sources Reviewed (`2026-12-29`)
- Right to Information Act, 2005: `https://cic.gov.in/sites/default/files/RTI-Act_English.pdf`
- Right to Information Rules, 2012 (DoPT): `https://dopt.gov.in/`
- Central RTI Online Portal: `https://rtionline.gov.in/`
- India Code: `https://www.indiacode.nic.in/`
- Central Information Commission: `https://cic.gov.in/`
- National Portal of India State/UT Directory: `https://www.india.gov.in/official-website-states-and-union-territories`
- State/UT Portals: Maharashtra (`rtionline.maharashtra.gov.in`), Karnataka (`rtionline.karnataka.gov.in`), Tamil Nadu (`rtionline.tn.gov.in`), Uttar Pradesh (`rtionline.up.gov.in`), Gujarat (`gic.gujarat.gov.in`), NCT of Delhi (`rtionline.delhi.gov.in`, flagged stale), Bihar (`sic.bihar.gov.in`), West Bengal (`wbic.gov.in`), Odisha (`rtiodisha.gov.in`), Kerala (`sic.kerala.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/rtiFeeExemptionFirstAppeal src/learn/LearnRoutes.test.jsx
npx eslint src/features/rtiFeeExemptionFirstAppeal src/learn/routes/rti-application-fee-exemption-first-appeal-assistant.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/rtiFeeExemptionFirstAppeal src/learn/routes/rti-application-fee-exemption-first-appeal-assistant.js
npm run build
```
