# Public Utility Right-of-Way Damage Compensation Guide (`#7313`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-utility-row-damage-compensation-guide`
  - Registry file: [`src/learn/routes/public-utility-row-damage-compensation-guide.js`](../src/learn/routes/public-utility-row-damage-compensation-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` untouched).
- **Feature directory:** [`src/features/publicUtilityRowDamageGuide/`](../src/features/publicUtilityRowDamageGuide/)
  - `schema.js` — Strict validators for ISO calendar dates, official source entries, claim-routing inputs, contractor clue inputs, follow-up logs, and correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for OTPs, vehicle plates, IFSC/UPI, house/flat/survey/khasra numbers, bank accounts, and work-order/tender/claim/RTI IDs; enforces HTTPS-only URLs and CSV formula-injection escaping.
  - `catalog.js` — Official statutory and portal references (`dataKind: 'official_reference'`), 9 state/UT profiles (including generic fallback), 8 utility categories, 4 damage categories, 6 land-tenure settings, contractor field-clue guides, evidence preservation checklist, follow-up stages, escalation ladder, and transparent edge-case records (`expired`, `stale`, `unavailable`, and `conflicting`).
  - `engine.js` — Pure logic for source freshness (`>180 days` stale detection, missing dates/URLs, conflicting/expired/unavailable states), jurisdiction- and utility-aware claim routing (including immediate `112` safety hazard banner, MoP 2024 vs superseded 2015 transmission guideline notes, `<66 kV` exclusion, PMP Act s. 10/11 Competent Authority → District Judge routing, tenant/highway/livelihood distinctions), contractor/agency clue matcher, privacy-safe inspection-request notice draft builder, JSON/CSV exports, and correction-draft formatting.
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction and safe in-memory fallback.
  - `translations.js` — Bilingual UI labels (`en`, `hi`) and plain-language glossary.
  - `GuidePanels.jsx` — Accessible panels for contractor/agency ID, evidence checklist & draft builder, local follow-up log, escalation ladder, official sources directory, gap/correction report builder, and glossary.
  - `PublicUtilityRowDamageGuide.jsx` — Responsive, keyboard-accessible main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with DoT, MoP, MoPNG, NHAI, PNGRB, any state government, electricity utility, or local body. It does not file claims, calculate binding awards, guarantee outcomes, or show live ticket status.
2. **No live portal integration:** All statutory references, URLs, and caveats are static curated records (`dataKind: 'official_reference'`). No remote portal status or automated filing is connected.
3. **No invented fees or deadlines:** Where state-specific filing fees, court fees, defect-liability windows, or citizen-charter SLAs vary by state/notification, the guide explicitly displays *"Not verified — check official portal"* instead of fabricating values.
4. **Restoration vs. private compensation:** Road-cut bank guarantees and PWD/CPWD restoration charges normally pay the public authority to repair the street itself — not private wall, crop, or shop-income losses.
5. **Transparent edge-case entries:**
   - `src-mop-row-2015-expired` (`dataStatus: 'expired'`) marks the 15 Oct 2015 MoP transmission RoW guideline (85%/15%) as superseded by the 14 June 2024 guidelines (200%/30% for `>=66 kV` lines, subject to state adoption).
   - `src-up-jansunwai` (`lastVerifiedDate: '2026-03-10'`, `dataStatus: 'stale'`) demonstrates `>180 days` staleness warnings relative to `2026-12-29`.
   - `src-legacy-gatishakti-unavailable` (`dataStatus: 'unavailable'`) notes that legacy `gatishaktisanchar.gov.in` / `sugamsanchar.gov.in` URLs moved to `eservices.dot.gov.in`.
   - `src-conflicting-municipal-rate` (`dataStatus: 'conflicting'`) highlights conflicting municipal restoration vs. private shopkeeper loss circulars.
6. **West Bengal state portal omission:** Rather than guessing an unverified state grievance URL, West Bengal falls back to `src-cpgrams` with an explicit note to verify official `.gov.in` state portals.

## Update & Maintenance Process
- Re-verify official URLs, state grievance portals, and MoP/DoT/PNGRB/NHAI RoW notifications every **90–180 days**. Update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js`.
- If a link moves, conflicts, or expires, mark `dataStatus` as `'stale'`, `'expired'`, `'conflicting'`, or `'unavailable'` instead of silently deleting caveats or guessing URLs.
- Contributors can use Tab 7 (*Report Gap*) to generate a sanitized issue description containing zero personal data.
- Re-run tests, lint, security lint, and production build after any catalog or engine change.

## Official Sources Reviewed (`2026-12-29`)
- India Code (Central & State Acts): `https://www.indiacode.nic.in/`
- eGazette of India: `https://egazette.gov.in/`
- DoT — Telecommunications Act, 2023 & RoW Rules, 2024: `https://dot.gov.in/`
- DoT eServices / GatiShakti Sanchar: `https://eservices.dot.gov.in/`
- Call Before u Dig (CBuD): `https://cbud.gov.in/`
- Ministry of Power (Works of Licensees Rules, 2006 & RoW Guidelines 2024 / superseded 2015): `https://powermin.gov.in/`
- PNGRB (City Gas / Pipelines): `https://pngrb.gov.in/`
- MoRTH: `https://morth.gov.in/`
- NHAI: `https://nhai.gov.in/`
- CPGRAMS: `https://pgportal.gov.in/`
- NALSA: `https://nalsa.gov.in/`
- State Portals: Maharashtra (`grievances.maharashtra.gov.in`, `www.mahadiscom.in`), Karnataka (`ipgrs.karnataka.gov.in`, `www.bescom.co.in`), Tamil Nadu (`cmhelpline.tn.gov.in`, `www.tnpdcl.org`), Uttar Pradesh (`jansunwai.up.nic.in` [flagged stale], `www.uppcl.org`), Delhi (`pgms.delhigovt.nic.in`), Gujarat (`swagat.gujarat.gov.in`, `www.mgvcl.com`), Rajasthan (`sampark.rajasthan.gov.in`, `energy.rajasthan.gov.in/rvpn`), West Bengal (`www.wbsetcl.in`).

## Verification Commands
```bash
npx vitest run src/features/publicUtilityRowDamageGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicUtilityRowDamageGuide src/learn/routes/public-utility-row-damage-compensation-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicUtilityRowDamageGuide src/learn/routes/public-utility-row-damage-compensation-guide.js
npm run build
```
