# Rental Housing Public Authority Jurisdiction & Remedy Decision Tree (`#7487`)

## Architecture & Conflict-Free Route
- **Auto-discovered route:** `/learn/rental-housing-jurisdiction-remedy-decision-tree`
  - Registry file: [`src/learn/routes/rental-housing-jurisdiction-remedy-decision-tree.js`](../src/learn/routes/rental-housing-jurisdiction-remedy-decision-tree.js) (auto-loaded by `src/learn/LearnRoutes.jsx`, so shared files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/rentalHousingJurisdictionTree/`](../src/features/rentalHousingJurisdictionTree/)
  - `schema.js` — Schema version, `RULE_VERSION`, `STALE_AFTER_DAYS` (180), real-calendar ISO date validator, and boundary validators for sources, decision inputs, local reports, conflict reviews, and correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds rental-specific redaction (flat/house/door/unit numbers, UPI, IFSC, bank accounts, agreement/case/RERA/FIR reference IDs, OTPs, vehicle numbers), sensitive pattern detection, HTTPS-only URL checks, query/fragment stripping, and CSV formula-injection escaping.
  - `catalog.js` — Source-backed official references (`official_reference`), clearly labeled illustrative edge cases (`illustrative_edge_case`), 10 modeled public authorities, 7 State/UT jurisdiction profiles + fallback (`other_ut`), tenancy types, issue categories, agreement statuses, statutory rent bands, conflict records, and evidence checklists.
  - `engine.js` — Pure, deterministic, explainable rule engine emitting ordered `decisionPath` trace nodes, uncertainty states, active conflicts, source freshness checks, process stages, escalation ladder, append-only redacted audit events, structured conflict review updates, sanitized prep briefs, JSON bundle exports, and formula-safe CSV exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_rental_jurisdiction_tree_v1`) with automatic pre-save redaction, session-only privacy mode toggle (clears and avoids `localStorage`), and safe in-memory fallback.
  - `translations.js` — Bilingual UI labels (`en`, `hi`) and searchable plain-language glossary.
  - `TreePanels.jsx` — Accessible UI panels for decision trace, process stages & escalation ladder, conflict review workflow, strictly separated Official vs. Unverified local reports, append-only audit history, official source freshness directory, and gap-reporting/glossary tools.
  - `RentalHousingJurisdictionTree.jsx` — Responsive main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only badges, clear visual separation between official/derived/unverified/illustrative cards, `prefers-reduced-motion`, and `@media print`.

## Configuration & Data Model
| Constant | File | Purpose |
| --- | --- | --- |
| `SCHEMA_VERSION` | `schema.js` | Version of persisted workspace shape (`1`) |
| `RULE_VERSION` | `schema.js` | Traceable decision-rule revision (`2026.12.29-v1`) |
| `DEFAULT_REFERENCE_DATE` | `schema.js` | Reference date used for staleness checks (`2026-12-29`) |
| `STALE_AFTER_DAYS` | `schema.js` | Threshold flagging sources stale (`180` days) |
| `MAX_LOCAL_RECORDS` | `schema.js` | Bound on local unverified reports (`50`) |
| `MAX_AUDIT_EVENTS` | `schema.js` | Bound on append-only local audit log (`150`) |
| `STORAGE_KEY` | `storage.js` | Local persistence key (`chs_rental_jurisdiction_tree_v1`) |

### Data-Kind Separation
Every entity is explicitly classified so citizens never confuse guidance with government authority:
- `official_reference` — Statutes and official `.gov.in` / `.nic.in` portals with `effectiveDate` and `lastVerifiedDate`.
- `derived_guidance` — Deterministic decision-tree outputs and local audit logs.
- `local_report_unverified` — User-submitted reminders/notes saved strictly on-device (or session memory) with PII redaction.
- `illustrative_edge_case` — Transparent demonstration entries for `conflicting` guidance and `unavailable` portal URLs (never disguised as official orders).

## Official Sources & Dates Reviewed (`2026-12-29`)
| Source ID | Title | URL | Effective | Last Verified | Status |
| --- | --- | --- | --- | --- | --- |
| `src-mohua-mta` | Model Tenancy Act, 2021 (MoHUA) | `https://mohua.gov.in/` | `2021-06-02` | `2026-12-29` | `verified_current` |
| `src-indiacode-tpa` | India Code (TPA 1882 & Central Acts) | `https://www.indiacode.nic.in/` | `1882-07-01` | `2026-12-29` | `verified_current` |
| `src-tn-tenancy` | Tamil Nadu Tenancy Portal (TNRRRLT 2017) | `https://www.tenancy.tn.gov.in/` | `2019-02-22` | `2026-12-29` | `verified_current` |
| `src-up-awas` | UP Housing & Urban Planning (2021 Act) | `https://upawas.up.gov.in/` | `2021-08-18` | `2026-12-29` | `verified_current` |
| `src-mh-housing` | Maharashtra Housing Dept (MRC Act, 1999) | `https://housing.maharashtra.gov.in/` | `2000-03-31` | `2026-12-29` | `verified_current` |
| `src-mh-maharera` | MahaRERA Official Portal | `https://maharerait.maharashtra.gov.in/` | `2017-05-01` | `2026-12-29` | `verified_current` |
| `src-ka-kaveri` | Karnataka Kaveri Online Services | `https://kaveri.karnataka.gov.in/` | `2023-03-01` | `2026-12-29` | `verified_current` |
| `src-ejagriti` | e-Jagriti Unified Consumer Portal | `https://e-jagriti.gov.in/` | `2024-01-01` | `2026-12-29` | `verified_current` |
| `src-nch-1915` | National Consumer Helpline (1915) | `https://consumerhelpline.gov.in/` | `2019-07-20` | `2026-12-29` | `verified_current` |
| `src-nalsa` | NALSA Legal Aid & Lok Adalat | `https://nalsa.gov.in/` | `1995-11-09` | `2026-12-29` | `verified_current` |
| `src-lsams` | LSAMS Online Legal Aid Application | `https://scourtapp.nic.in/lsams/` | `2020-01-01` | `2026-12-29` | `verified_current` |
| `src-dl-drc-old` | Delhi Rent Control Act, 1958 Reference | `https://sansad.in/rs/elibrary` | `1959-02-09` | `2026-05-01` | `verified_current` |
| `src-assam-stale-check` | Assam Tenancy Act, 2021 (needs re-check) | `https://www.indiacode.nic.in/` | `2021-12-01` | `2026-04-10` | `stale` |
| `src-ap-stale-check` | AP Tenancy Act, 2017 (needs re-check) | `https://www.indiacode.nic.in/` | `2018-04-16` | `2026-03-15` | `stale` |
| `src-legacy-edaakhil-superseded` | Legacy e-Daakhil Reference | `https://e-jagriti.gov.in/` | `2020-09-07` | `2026-12-29` | `superseded` |

## Limitations & Safety Boundaries
1. **No official determination or filing:** This tool never decides legal rights, never verifies user facts, and never submits applications or complaints to any authority.
2. **No invented fees or SLAs:** State filing fees, stamp duty rates, citizen-charter timelines, and appeal limitation periods are explicitly labeled *"Not verified — check official portal"*.
3. **Offline-only storage:** No backend API or third-party tracker receives entered text; `localStorage` is skipped entirely when **Session-only privacy mode** is enabled.
4. **Source maintenance:** Review `OFFICIAL_SOURCES` and `CONFLICT_CATALOG` every **90–180 days**. Mark changed links as `stale`, `conflicting`, `unavailable`, or `superseded` instead of silently deleting caveats.

## Automated Verification Commands
```bash
npx vitest run src/features/rentalHousingJurisdictionTree src/learn/LearnRoutes.test.jsx
npx eslint src/features/rentalHousingJurisdictionTree src/learn/routes/rental-housing-jurisdiction-remedy-decision-tree.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/rentalHousingJurisdictionTree src/learn/routes/rental-housing-jurisdiction-remedy-decision-tree.js
npm run build
```

## Manual Verification Notes
1. Open `/learn/rental-housing-jurisdiction-remedy-decision-tree` and verify the non-determination banner is visible above the fold.
2. Select **Tamil Nadu → Private Residential → Security Deposit → Written & registered** and verify `Primary Forum` resolves to `State Designated Rent Authority` with 3-tier escalation (`Rent Authority → Rent Court → Rent Tribunal`).
3. Toggle **Urgent forcible lockout, safety threat, or active utility cut-off** and confirm `Emergency 112 / Local Police Station` becomes primary while preserving the civil tenancy forum as secondary.
4. Select **Maharashtra → Security Deposit** and open **Conflict Review**; confirm both positions with source dates render side by side, record a review containing a dummy phone number (`9876543210`), and confirm it is redacted in the saved review and audit log.
5. Open **Records & Reports**, enter a flat number and phone number, confirm the **Privacy Shield active** alert appears, save the record, and verify it is labeled **Unverified Local** with redactions applied.
6. Export **JSON bundle** and **CSV (unverified)**; inspect that formula prefixes (e.g., `=SUM(...)`) are neutralized with a leading `'`.
7. Navigate tabs using keyboard (`ArrowLeft`, `ArrowRight`, `Home`, `End`) and confirm visible `:focus-visible` outline and ≥44px touch targets on narrow mobile viewport (`375px`).
8. Toggle **Session-only privacy mode** and confirm `localStorage` entry `chs_rental_jurisdiction_tree_v1` is removed.
9. Switch language to **हिन्दी (Hindi)** and verify header, disclaimer, tabs, and glossary headings render accurately.
10. Change **Source check date** forward beyond 180 days (e.g., `2027-09-01`) and verify **Official Sources** automatically flags previously current sources as `Stale (>180 days)`.
