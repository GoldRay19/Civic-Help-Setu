# Urban Flooding Hotspot Reporting & Drainage Accountability Dashboard (`#6855`)

## 1. Overview & Scope Boundary
- **Issue:** `#6855` — `[NSOC26][level3][feature] Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard`
- **Route:** `/learn/urban-flooding-hotspot-reporting` (auto-discovered via [`src/learn/routes/urban-flooding-hotspot-reporting.js`](../src/learn/routes/urban-flooding-hotspot-reporting.js); zero edits to `src/App.jsx`, `Navbar.jsx`, or other shared files)
- **Feature module:** [`src/features/urbanFloodingHotspotReporting/`](../src/features/urbanFloodingHotspotReporting/)
- **Schema version:** `2.0.0` (with forward migration helper `migrateLegacyReport()` from `1.0.0`)

> **Scope & safety disclaimer:** Information and navigation aid only — **not** a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome. For life-threatening flooding emergencies, contact local emergency services (`112` in India) directly.

## 2. Overlap Audit with Existing Repository Assets
Before implementation, existing flood and drainage modules in Civic Help Setu were audited so this feature adds a focused, non-colliding module:
- `src/pages/UpFloodResponseBoard.jsx` (`/flood-board`) — UP-only community incident board.
- `src/pages/FloodDepthReportingWorkspace.jsx` (`/flood-depth-reports`) — depth estimation workflow with server duty-officer review.
- `src/features/stormwaterAccountability/` (`/stormwater-accountability`) — multi-state stormwater source review & citizen checklist workspace.
- `src/features/municipalDrainageOutfallDirectory/` (`/learn/municipal-drainage-outfall-directory`) — mapped outfall & maintenance responsibility directory (`#5629`).
- `src/features/drainageCatchmentDesilting/` — educational catchment & Mumbai ward register learning module.
- `src/features/urbanFloodingHotspotReporting/` (`#6855`, this module) — local-first 4-step geospatial waterlogging wizard with coarse grid rounding, deterministic Haversine + date + obstruction deduplication clusters, ward trend aggregation, EXIF-aware evidence validation, sensitive-submission withholding, multi-state/district conflict & missing-data transparency, and outdated-information receipts.

## 3. Data Flow
```mermaid
flowchart LR
  A["Resident 4-Step Wizard\n(State/District/Ward, Date,\nDepth Range, Obstruction)"] --> B["Validation & Coarse Rounding\n(round to 3 decimals ~110 m)"]
  A --> C["Optional Evidence Check\n(ext, MIME, 5 MB, magic bytes,\ncanvas EXIF strip)"]
  B --> D["PII Scanner & Redactor\n(Aadhaar, PAN, phone, email,\nUPI, IFSC, flat no., plate, OTP)"]
  D -->|"Clean"| E["Public-Eligible Local Report"]
  D -->|"Sensitive detected"| F["Withheld Private Draft\n(Excluded from clusters & exports)"]
  E --> G["Geospatial Deduplication Engine\n(Haversine <= 250 m, <= 2 days,\nsame ward, obstruction)"]
  G --> H["Ward Trend Aggregation\n(Unique vs raw counts,\nrecurring hotspots, gaps)"]
  I["Authoritative Sources &\nMaintenance Disclosures"] --> J["Freshness Evaluator\n(1d / 7d / 30d / 90d / 180d)"]
  J --> H
  H --> K["Accessible Dashboard UI\n(List/Table + SVG Grid + Exports)"]
  C -->|"Metadata only"| E
```

- **Local-only storage (`storage.js`):** Data persists under `civic.ufhr6855.v2:<scope>` in `localStorage`, automatically falling back to an in-memory `Map` when storage is unavailable or blocked. Nothing is transmitted to remote servers.
- **Public vs. private boundary (`privacy.js`):** `toPublicReportSummary()` returns `null` for any record flagged `withheldFromPublic` or `privacyStatus === 'redacted_sensitive'`. JSON export runs `stripForbiddenKeys()`, and CSV export neutralizes spreadsheet formula injection (CWE-1236) via `escapeCsvCell()`.

## 4. Storage, Identity Protection & Known Limitations
| Item | Policy |
| --- | --- |
| Stored locally | Coarse coordinates (`~110 m` rounded), observation date/window, depth range, obstruction tag, screened notes, optional image metadata (never raw bytes), and local outdated-info receipts (`UFHR-COR-...`). |
| Never stored | Reporter names, phone numbers, email addresses, Aadhaar/PAN, bank/IFSC/UPI values, exact house/flat/door numbers, vehicle plates, OTP/PIN/passwords, or original EXIF/GPS tags. |
| Evidence limitations | Raster images (`JPEG`, `PNG`, `WebP`) are re-encoded onto a clean canvas to strip EXIF/GPS tags when browser decoding APIs are available. **PDF metadata, faces, vehicle plates, house numbers, and text printed inside images are NOT automatically removed.** |
| Live feeds | No live IMD rainfall API or municipal work-order feed is connected. All official disclosures older than their tier limit are downgraded to `Unverified (stale downgrade)`. |
| Retention | Local drafts remain in the browser until the user clicks **Clear local data**. |

## 5. Authoritative Sources, Freshness & Conflict Handling
| Freshness Tier | Max Age | Behaviour When Exceeded |
| --- | --- | --- |
| `live_rainfall_alert` (IMD) | **1 day** | Auto-downgraded to `unverified` (`isStale: true`) |
| `work_order_status` | **7 days** | Auto-downgraded to `unverified` (`isStale: true`) |
| `desilting_schedule` | **30 days** | Auto-downgraded to `unverified` (`isStale: true`) |
| `municipal_grievance` | **90 days** | Auto-downgraded to `unverified` (`isStale: true`) |
| `statutory_guideline` | **180 days** | Auto-downgraded to `unverified` (`isStale: true`) |

- **State & district accuracy:** Covers Maharashtra/Mumbai (`BMC`), Delhi/South Delhi (`MCD` + `PWD`/`I&FC`/`DDA`/`NHAI` split), Tamil Nadu/Chennai (`GCC` vs `CMWSSB`), Karnataka/Bengaluru Urban (`BBMP` vs `BWSSB`), and Uttar Pradesh/Lucknow (intentionally illustrating missing district portal metadata without fabricating URLs), plus central references (`NDMA`, `IMD`, `MoHUA/CPHEEO`, `CPGRAMS`, `RTI Online`, `MHA`).
- **Incomplete & conflicting official data:** Missing fields (e.g., `completion_certificate_url`, `desilting_schedule_url`) are rendered explicitly. Conflicting claims (such as Delhi Ward 158 `MCD` vs `PWD/I&FC` handoff) are displayed side by side rather than silently picking one.
- All external URLs are strictly validated via `safeHttpUrl()` from `src/utils/safeContent.js`.

## 6. Maintenance Playbook
1. **Verify official sources on schedule:**
   - Rainfall / operational tiers: check prior to seasonal monsoon updates; update `lastVerifiedDate` only after opening the official HTTPS domain.
   - Municipal portals & statutory frameworks: quarterly review (or on Gazette / citizen charter change).
2. **Add a new state or district:**
   - Append a jurisdiction entry to `JURISDICTIONS` in `dataset.js` with canonical `.gov.in` / `.nic.in` HTTPS URL (or mark `dataStatus: 'missing'` if unverified — never guess deep links).
   - Add matching source metadata to `AUTHORITATIVE_SOURCES` and disclosure record (or leave absent to trigger transparent missing-record notice) in `OFFICIAL_MAINTENANCE_RECORDS`.
3. **Schema evolution:**
   - Bump `SCHEMA_VERSION` in `schemas.js` and extend `migrateLegacyReport()` so previously saved browser drafts upgrade cleanly without losing data.
4. **Update freshness reference:**
   - `REFERENCE_DATE` in `schemas.js` anchors deterministic unit-test freshness checks; update alongside verified dataset snapshots.

## 7. Outdated-Information Reporting Workflow
1. Open the **Outdated Info & Privacy** tab on `/learn/urban-flooding-hotspot-reporting`.
2. Select the target source/ward disclosure ID, issue category (`stale_url`, `wrong_jurisdiction`, `conflict_update`, `missing_schedule`, or `privacy_concern`), optional HTTPS replacement URL, and plain-language summary.
3. Automated zero-PII screening rejects personal phone numbers, emails, Aadhaar/PAN, UPI/IFSC, exact addresses, plates, and non-HTTPS URLs.
4. Valid submissions save a local receipt (`UFHR-COR-...`) in browser storage so contributors can file a clean repository issue/PR referencing the target ID and official URL.
5. Maintainers verify the cited official source, update `dataset.js` with a bumped `DATASET_VERSION` and updated `lastVerifiedDate`, and re-run the test suite.

## 8. Verification Commands
```bash
npx vitest run src/features/urbanFloodingHotspotReporting/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanFloodingHotspotReporting/ src/learn/routes/urban-flooding-hotspot-reporting.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/urbanFloodingHotspotReporting/ src/learn/routes/urban-flooding-hotspot-reporting.js
npm run contracts:check
npm run build
```
