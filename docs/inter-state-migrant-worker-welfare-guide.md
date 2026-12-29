# Inter-State Migrant Worker Welfare and Registration Guide (`#7272`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/inter-state-migrant-worker-welfare-guide`
  - Route registry file: [`src/learn/routes/inter-state-migrant-worker-welfare-guide.js`](../src/learn/routes/inter-state-migrant-worker-welfare-guide.js) (picked up automatically by `src/learn/LearnRoutes.jsx`, so `src/App.jsx` and other shared files remain untouched).
- **Feature directory:** [`src/features/interStateMigrantWelfareGuide/`](../src/features/interStateMigrantWelfareGuide/)
  - `catalog.js` — Official central and state sources with explicit `jurisdiction`, `lastVerifiedDate`, `dataStatus`, `feeNote`, `deadlineNote`; 10 corridor state/UT profiles + safe `other-fallback` profile; work sectors; hiring modes; ration card types; welfare programs; checklist; national helplines; escalation ladder; glossary; and clearly tagged `illustrative_edge_case` entries.
  - `schema.js` — Strict validators for ISO calendar dates, official source entries, workflow inputs, and correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds redaction for benefit/UAN/BOCW/ration IDs, bank accounts, IFSC, UPI, OTP/PIN, and labeled names; strips disallowed upload/credential keys; enforces HTTPS-only external links; escapes CSV cells against formula injection.
  - `engine.js` — Pure branching logic for origin/destination corridors, same-state vs inter-state detection, sector & hiring-mode routing, ONORC ration portability, emergency/safeguard triggers, source freshness (`>180 days` stale detection, conflicting, expired, unavailable, missing metadata), redacted TXT/JSON/CSV exports, and sanitized data-gap drafts.
  - `storage.js` — Consent-gated, redacted browser-only persistence with safe in-memory fallback and one-click clear/reset.
  - `translations.js` — Multilingual UI copy (`en`, `hi`, `mr`).
  - `GuidePanels.jsx` — Accessible workflow panels with non-color-only status badges, live regions, source citations, empty state, and sanitized correction-draft generator.
  - `InterStateMigrantWelfareGuide.jsx` — Responsive main workspace reusing `StandardPageHeader` and `AsyncStateContainer` (`loading`, `empty`, `error`, `ready`), keyboard-navigable tabs, offline banner, and consent controls.
  - `workspace.css` — Mobile-first responsive CSS with `:focus-visible`, 44px minimum touch targets, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Informational only:** Civic Help Setu is independent and not affiliated with any government department, labour commissioner, or welfare board. It does not submit applications, guarantee benefits, or provide legal determinations.
2. **No sensitive data collection:** No document uploads, Aadhaar numbers, UANs, bank details, or OTPs are requested. Notes are redacted automatically, and local persistence requires explicit opt-in consent.
3. **No invented fees, deadlines, or cash entitlements:** State-specific registration fees, renewal grace periods, and welfare benefit amounts vary by board notification and are marked *"Not verified here — confirm directly on the official portal or District Labour Office"* rather than estimated.
4. **Transparent edge cases:** `src-state-up` (`2026-04-10`) demonstrates the `>180 days` stale warning relative to `2026-12-30`. Three entries tagged `dataKind: 'illustrative_edge_case'` demonstrate transparent handling of `conflicting`, `expired`, and `unavailable` data.
5. **Fallback state guidance:** Workers from States/UTs outside the 10 profiled corridors receive central frameworks (`e-Shram`, `ONORC`, `SAMADHAN`, `CPGRAMS`, `NALSA`) with clear local-verification guidance instead of borrowed rules from another state.

## Data-Update & Maintenance Process
1. Re-verify official HTTPS URLs, renewal rules, and state portal statuses every **90–180 days** (update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js`).
2. If a circular expires, conflicts across states, or a link goes offline, set `dataStatus` to `'expired'`, `'conflicting'`, `'stale'`, or `'unavailable'` instead of inventing replacements.
3. Contributors can use **Tab 6 (Sources & Gaps)** to prepare a redacted correction summary before filing a PR or issue.
4. Re-run tests, lint, security lint, and production build after every catalog or rule update.

## Official Sources Reviewed (`2026-12-30`)
- e-Shram: `https://eshram.gov.in/` (Helpdesk `14434`)
- Ministry of Labour & Employment: `https://labour.gov.in/`
- India Code (ISMW Act 1979, BOCW Act 1996, UWSS Act 2008, OSHWC Code 2020): `https://www.indiacode.nic.in/`
- Shram Suvidha: `https://shramsuvidha.gov.in/`
- SAMADHAN: `https://samadhan.labour.gov.in/`
- NFSA / ONORC: `https://nfsa.gov.in/`
- IMPDS / Mera Ration: `https://impds.nic.in/` (Helpline `14445`)
- CPGRAMS: `https://pgportal.gov.in/`
- NALSA Legal Aid: `https://nalsa.gov.in/` (Helpline `15100`)
- DigiLocker: `https://www.digilocker.gov.in/`
- UIDAI: `https://uidai.gov.in/`
- PM-JAY: `https://pmjay.gov.in/`
- EPFO: `https://www.epfindia.gov.in/`
- ESIC: `https://www.esic.gov.in/`
- State portals: Bihar (`state.bihar.gov.in/labour/`), Uttar Pradesh (`upbocw.in`, marked stale), Jharkhand (`shramadhan.jharkhand.gov.in`), Odisha (`labour.odisha.gov.in`), West Bengal (`wblc.gov.in`), Maharashtra (`mahabocw.in`), Delhi (`labour.delhi.gov.in`), Gujarat (`col.gujarat.gov.in`), Karnataka (`labour.karnataka.gov.in`), Tamil Nadu (`labour.tn.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/interStateMigrantWelfareGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/interStateMigrantWelfareGuide src/learn/routes/inter-state-migrant-worker-welfare-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/interStateMigrantWelfareGuide src/learn/routes/inter-state-migrant-worker-welfare-guide.js
npm run build
```
