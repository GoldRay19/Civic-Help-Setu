# Street Vendor Certificate of Vending and Town Vending Committee Guide (`#7297`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/street-vendor-cov-tvc-guide`
  - Registry file: [`src/learn/routes/street-vendor-cov-tvc-guide.js`](../src/learn/routes/street-vendor-cov-tvc-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` are untouched).
- **Feature directory:** [`src/features/streetVendorCovTvcGuide/`](../src/features/streetVendorCovTvcGuide/)
  - `schema.js` — Strict validators for ISO calendar dates, follow-up tracker entries, official source records, administrator staging drafts, and grievance preparation inputs (rejects `claimsLiveStatus: true` and impossible dates).
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, plus street-vendor-specific redaction for CoV/survey/LoR tokens, OTPs, IFSC, UPI handles, bank account numbers, shop/stall numbers, and vehicle plates; enforces HTTPS-only `.gov.in`/`.nic.in` links and formula-safe CSV exports.
  - `catalog.js` — Source-traceable central framework (`Street Vendors Act, 2014`), verified portal URLs, state/ULB variation profiles (`MCD`, `NDMC`, `BMC`, `PMC`, `BBMP`, `GCC`, generic fallback), workflow checklists, vending-zone classes, `CoV` vs. `PM SVANidhi` comparison, and explicit illustrative edge-case records (`conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure logic for source freshness (`90 days` for contact records, `180 days` for policy sources), jurisdiction-aware routing with zero cross-ULB contact leakage, ULB contact search, masked grievance draft generation, administrator staging updates, and validated JSON/CSV bundle import/export.
  - `storage.js` — Versioned browser-local persistence (`chs.street_vendor_cov_tvc_guide.v1`) with pre-save PII redaction, corrupt-payload recovery, and SSR/private-mode memory fallback.
  - `translations.js` — Bilingual (`en` / `hi`) plain-language UI copy, safeguards, status labels, and glossary.
  - `uiConstants.js` — Shared option lists for survey status and grievance notice types.
  - `CitizenPanels.jsx` — Accessible citizen panels (Workflow Router, Zones & PM SVANidhi, TVC & ULB Contacts, Evidence Checklist & Follow-Up Tracker, Grievance Draft Builder, Official Sources & Glossary).
  - `AdminMaintenancePanel.jsx` — Dedicated local-staging administrator maintenance workspace (health dashboard, status filter, add/edit form with strict validation, reset-to-baseline, JSON/CSV export, and validated JSON import).
  - `StreetVendorCovTvcGuide.jsx` — Main responsive, WCAG-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Key Assumptions & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with MoHUA, any State Government, ULB, or Town Vending Committee. Nothing entered here is submitted to a government portal or guarantees a certificate, vending spot, or legal outcome.
2. **No live government integration:** Survey status, vending-zone availability, and application status are never claimed as live.
3. **No invented fees, deadlines, or contacts:** Unverified municipal fees, renewal periods, objection deadlines, and direct TVC contacts are explicitly labeled `unverified`, `stale`, or `unavailable`.
4. **Strict local-body scoping:** Delhi `MCD` portal support (`155305` / `support-mcd@mcd.nic.in`) is explicitly marked **not a direct TVC contact** and **MCD only** — it is never surfaced for `NDMC` or unindexed local bodies.
5. **Illustrative edge-case transparency:** Entries flagged `dataKind: 'illustrative_edge_case'` demonstrate conflicting ward notices and expired survey objection windows; `src-mh-pmc-portal` carries `lastVerifiedDate: '2026-04-12'` to demonstrate the `>180 day` stale warning relative to `2026-12-29`.
6. **Administrator maintenance is local staging only:** Changes in Admin mode persist only in browser `localStorage` so maintainers can validate and export sanitized JSON/CSV bundles for PR review without implying live publishing.

## Content-Update & Maintenance Process
1. Switch to **Admin Maintenance (Local Preview)** mode to inspect records flagged `needs review`, `stale`, `conflicting`, `expired`, or `unavailable`.
2. Re-verify every URL, contact purpose, and notice date directly on the official `.gov.in` or `.nic.in` source (every **90 days** for contact records, **180 days** for statutory/policy sources).
3. Record a short `changeReason` for the audit trail; if a notice conflicts or expires, mark it `conflicting` or `expired` rather than silently guessing a replacement.
4. Export the sanitized JSON staging bundle, update `src/features/streetVendorCovTvcGuide/catalog.js` and `GUIDE_META.ruleVersion` via a pull request, and re-run verification checks before merging.

## Official Sources Reviewed (`2026-12-29`)
- Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014: `https://www.indiacode.nic.in/handle/123456789/2122` and `https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf`
- Ministry of Housing and Urban Affairs (MoHUA): `https://mohua.gov.in/`
- DAY-NULM: `https://nulm.gov.in/`
- PM SVANidhi (credit scheme, separate from CoV): `https://pmsvanidhi.mohua.gov.in/`
- National Government Services Portal: `https://services.india.gov.in/`
- CPGRAMS Public Grievance Portal: `https://pgportal.gov.in/`
- RTI Online (central authorities only): `https://rtionline.gov.in/`
- MCD Street Vendor Citizen Portal (MCD only; portal helpdesk, not direct TVC): `https://mcdonline.nic.in/stvendor/web/citizen/info`
- General ULB portal roots (street-vendor fees/deadlines/TVC contacts marked `unverified` or `stale`): `https://portal.mcgm.gov.in/`, `https://pmc.gov.in/`, `https://bbmp.gov.in/`, `https://chennaicorporation.gov.in/gcc/online-services`

## Verification Commands
```bash
npx vitest run src/features/streetVendorCovTvcGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/streetVendorCovTvcGuide src/learn/routes/street-vendor-cov-tvc-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/streetVendorCovTvcGuide src/learn/routes/street-vendor-cov-tvc-guide.js
npm run build
```
