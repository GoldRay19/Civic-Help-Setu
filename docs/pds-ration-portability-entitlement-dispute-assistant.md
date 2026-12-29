# Public Distribution System (PDS) Ration Portability & Entitlement Dispute Assistant (`#7274`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/pds-ration-portability-entitlement-dispute-assistant`
  - Registry file: [`src/learn/routes/pds-ration-portability-entitlement-dispute-assistant.js`](../src/learn/routes/pds-ration-portability-entitlement-dispute-assistant.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, so shared files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/pdsRationPortabilityAssistant/`](../src/features/pdsRationPortabilityAssistant/)
  - `schema.js` — Strict validators for ISO calendar dates, official source entries, entitlement check inputs, local follow-up entries, and zero-PII correction drafts, plus freshness-window constants.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus PDS-specific redaction for OTP/PIN codes, ration card numbers, FPS dealer IDs, IFSC/UPI, bank accounts, house/flat numbers, and DGRO/SFC/PDS/ONORC/RTI reference IDs; also provides HTTPS-only URL checks and CSV formula-injection neutralization.
  - `catalog.js` — Official statutory and portal references (`indiacode.nic.in`, `nfsa.gov.in`, `dfpd.gov.in`, `impds.nic.in`, `pgportal.gov.in`, `rtionline.gov.in`, `uidai.gov.in`, `consumerhelpline.gov.in` marked `out_of_scope`), 6 state profiles (Maharashtra, Uttar Pradesh, NCT of Delhi, Karnataka, Bihar, Tamil Nadu) plus explicit `other` fallback, central NFSA baseline (`AAY` / `PHH`), 6 issue workflows with offline-first steps, evidence checklist, 5-tier escalation ladder, transparent gap entries (`missing`, `expired`, `unavailable`, `conflicting`), and plain-language glossary.
  - `engine.js` — Pure logic for source freshness evaluation (`30d` e-PoS, `60d` state portal, `90d` helpline, `180d` statutory), inter-state home-vs-destination routing, biometric failure fallback protocols, entitlement verification safeguards (blocking unconfirmed/non-NFSA calculations and state top-up assumptions), privacy-safe complaint draft generation, JSON/CSV formula-safe exports, and correction-issue draft formatting.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save redaction, corrupt-JSON recovery, and SSR-safe in-memory fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi`); statutory references remain in English to avoid unverified legal translation.
  - `AssistantPanels.jsx` — Accessible panels for source cards, entitlement safeguard checker, evidence checklist & draft builder (review-gated Copy/TXT/Print), local follow-up log with stage filter & JSON/CSV export, escalation ladder, source directory with search/filter, zero-PII gap reporter, and glossary.
  - `PdsRationPortabilityAssistant.jsx` — Responsive, keyboard-accessible (`ArrowLeft`/`ArrowRight`/`Home`/`End` tablist) workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Relationship to Existing PDS / Ration Tools
Existing routes and modules on `main` were preserved untouched to avoid regressions or merge conflicts:
- `/one-nation-one-ration-card-portability` (`OneNationOneRationCardPortabilityWorkspace.jsx` / `rationPortabilityException/`)
- `/nfsa-ration-workspace` (`NfsaRationWorkspace.jsx`)
- `/pds-epos-case-builder` (`pdsEposCase/`)
- `/learn/one-nation-one-ration-card-portability-troubleshooting`
- `/learn/public-distribution-ration-shop-grievance-tracker`
- `/learn/ration-card-household-member-change-guide` & `/learn/ration-card-member-addition-deletion-guide`

This module adds a unified end-to-end `/learn` assistant specifically covering all six `#7274` workflows (portability, member seeding, entitlement mismatch safeguards, biometric failure fallbacks, dealer complaints, and grievance escalation) in one isolated, conflict-free feature directory.

## Assumptions & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with DFPD, any State Food & Civil Supplies Department, UIDAI, DGRO, or any State Food Commission. Nothing entered is submitted to any government portal.
2. **Safeguards against unverified entitlement amounts:**
   - Only the central NFSA 2013 Schedule I baseline is calculated (`AAY`: 35 kg/household/month; `PHH`: 5 kg/seeded member/month).
   - `state_non_nfsa` and `unknown` card categories deliberately return `expectedCentralKg: null` instead of guessing quotas.
   - State top-ups (pulses, oil, sugar, festival kits, DBT cash-in-lieu) are explicitly excluded and flagged when selected.
   - Active PMGKAY free-grain pricing validity must be verified directly on `dfpd.gov.in`.
3. **No invented fees, addresses, or SLAs:** District DGRO street addresses, vigilance rosters (`src-district-dgro-roster`), local fees, and state-specific officer turnaround SLAs are marked `missing` or `unavailable` rather than fabricated.
4. **Transparent edge-case entries:**
   - `src-nfsa-helplines` is flagged `conflicting` because telecom routing for `1967` varies by state/operator.
   - `src-state-ka` is flagged `conflicting` due to changing state-level top-up/DBT notifications.
   - `src-state-up` (`lastVerifiedDate: '2026-10-01'`) demonstrates the `>60 days` stale warning relative to `2026-12-30`.
   - `src-legacy-state-entitlement` demonstrates an `expired` state top-up order (`expiresOn: '2026-03-31'`).
   - `src-nch-out-of-scope` flags the National Consumer Helpline as `out_of_scope` for statutory NFSA ration denials.
5. **Privacy & client-side storage:** All drafts and follow-up logs are browser-local (`localStorage` key `chs_pds_ration_portability_assistant_v1`) with automatic redaction before save/export. Clear local data on shared computers.

## Data-Update & Maintenance Process
1. Review official URLs and circulars according to each source's `freshnessTier`:
   - `epos_portal`: every **30 days**
   - `state_portal`: every **60 days**
   - `helpline`: every **90 days**
   - `statutory`: every **180 days**
2. Update `lastVerifiedDate`, `status`, `expiresOn`, and `GUIDE_META.ruleVersion` in `src/features/pdsRationPortabilityAssistant/catalog.js`.
3. When a source goes offline, conflicts, or expires, update its `status` (`stale`, `conflicting`, `unavailable`, `expired`, `missing`) rather than deleting caveats or guessing URLs.
4. Contributors can generate a redacted issue description using Tab 7 (*Report Gap*).
5. Re-run tests, lint, security lint, and production build after any update.

## Official Sources Reviewed (`2026-12-30`)
- NFSA 2013 & Essential Commodities Act, 1955 / Legal Metrology Act, 2009: `https://www.indiacode.nic.in/`
- National Food Security Portal: `https://nfsa.gov.in/`
- DFPD Circulars & Orders: `https://dfpd.gov.in/`
- IM-PDS (ONORC): `https://impds.nic.in/`
- NFSA State Grievance Directory: `https://nfsa.gov.in/portal/online_grievance_portal.aspx`
- NFSA Toll-Free Helplines (`14445` / `1967`): `https://nfsa.gov.in/portal/toll_free_no.aspx` (marked `conflicting`)
- CPGRAMS: `https://pgportal.gov.in/`
- RTI Online (Central): `https://www.rtionline.gov.in/`
- UIDAI: `https://uidai.gov.in/`
- National Consumer Helpline: `https://consumerhelpline.gov.in/` (marked `out_of_scope`)
- State Portals: Maharashtra (`mahafood.gov.in`, `mahaepos.gov.in`), Uttar Pradesh (`fcs.up.gov.in`), Delhi (`nfs.delhi.gov.in`, `epos.delhi.gov.in`), Karnataka (`ahara.karnataka.gov.in`), Bihar (`epos.bihar.gov.in`), Tamil Nadu (`www.tnpds.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/pdsRationPortabilityAssistant src/learn/LearnRoutes.test.jsx
npx eslint src/features/pdsRationPortabilityAssistant src/learn/routes/pds-ration-portability-entitlement-dispute-assistant.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pdsRationPortabilityAssistant src/learn/routes/pds-ration-portability-entitlement-dispute-assistant.js
npm run build
```
