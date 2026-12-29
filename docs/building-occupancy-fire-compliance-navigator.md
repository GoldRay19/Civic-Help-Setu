# Building Occupancy & Fire Compliance Public-Record Navigator (`#7486`)

## Route & Zero-Conflict Architecture
- **Auto-discovered route:** `/learn/building-occupancy-fire-compliance-navigator`
  - Registry file: [`src/learn/routes/building-occupancy-fire-compliance-navigator.js`](../src/learn/routes/building-occupancy-fire-compliance-navigator.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`, leaving shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, existing fire/building learn routes) untouched.
- **Feature directory:** [`src/features/buildingOccupancyFireComplianceNavigator/`](../src/features/buildingOccupancyFireComplianceNavigator/)
  - `schema.js` — Schema constants (`SCHEMA_VERSION`, `RULE_VERSION`, `STALE_AFTER_DAYS = 180`, `LIVE_INTEGRATION = false`), strict real-calendar ISO date validation, clean HTTPS `.gov.in`/`.nic.in` URL validation, and boundary validators for sources, local notes, conflict reviews, source-gap drafts, and persisted workspace recovery.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`); adds building/property/certificate reference redaction, sensitive-pattern detection, non-defamatory wording detection, upload-key stripping, and CSV formula-injection neutralization.
  - `catalog.js` — Source-backed official `.gov.in`/`.nic.in` registry (Central + 7 states/UTs + `other_ut` fallback), 2 explicitly labeled `illustrative_edge_case` references (`conflicting` and `unavailable`), 9 public authorities, 8 linked public-record types (with prerequisite graph), 7 lifecycle stages, occupancy/height/use options, checklists, 2 synthetic walkthrough scenarios, and plain-language glossary.
  - `engine.js` — Pure, deterministic, explainable workflow engine emitting ordered `decisionPath` traces, cross-record discrepancy detection (OC vs. Final Fire NOC, Part-OC gaps, Provisional vs. Final NOC, RERA vs. OC, open memo vs. renewal, change of use, untraceable sanction plan), uncertainty flags, conflict review state transitions, append-only redacted audit log, source filtering, unsent JSON draft builder, TXT brief, JSON bundle, and formula-safe CSV exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_building_occupancy_fire_navigator_v1`) with pre-save redaction, upload-key stripping, session-only privacy mode toggle (clears browser copy and keeps state strictly in memory), and corrupted-JSON error reporting for recovery UI.
  - `translations.js` — Bilingual interface copy (`en` / `hi`).
  - `NavigatorPanels.jsx` — Accessible UI panels reusing `EmptyState` from `src/components/common/AsyncStatePanel.jsx`.
  - `BuildingOccupancyFireComplianceNavigator.jsx` — Main workspace reusing `StandardPageHeader`, `LoadingState`, and `ErrorState`.
  - `workspace.css` — Mobile-first styles (`bofr-` prefix), ≥44px touch targets, non-color-only badges, clear Official vs. Unverified separation, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

## Configuration Reference
| Constant | File | Value | Purpose |
| --- | --- | --- | --- |
| `SCHEMA_VERSION` | `schema.js` | `1` | Stored workspace schema version |
| `RULE_VERSION` | `schema.js` | `2026.12.29-bofr-v1` | Rule revision recorded on decision traces and audit logs |
| `DEFAULT_REFERENCE_DATE` | `schema.js` | `2026-12-29` | Reference date for source staleness checks |
| `STALE_AFTER_DAYS` | `schema.js` | `180` | Days after which sources are flagged `[OUTDATED]` |
| `MAX_LOCAL_NOTES` | `schema.js` | `50` | Bound on locally stored unverified notes |
| `MAX_AUDIT_EVENTS` | `schema.js` | `150` | Bound on append-only local audit log |
| `LIVE_INTEGRATION` | `schema.js` | `false` | Strictly no live government API requests |
| `STORAGE_KEY` | `storage.js` | `chs_building_occupancy_fire_navigator_v1` | Browser persistence key |

## Data-Class Separation & Safeguards
- `official_reference` — Published statutory/portal links (`.gov.in` / `.nic.in` only) with `effectiveDate`, `lastVerifiedDate`, and freshness badges (`[VERIFIED]`, `[OUTDATED]`, `[INCOMPLETE]`, `[CONFLICTING]`, `[UNAVAILABLE]`).
- `derived_guidance` — Explainable 5-step rule trace, cross-record conflict detections, and redacted audit events.
- `local_report_unverified` — User-submitted observation notes rendered inside dashed amber containers and tagged `USER NOTE · UNVERIFIED`. Never published, never treated as official determinations.
- `illustrative_edge_case` — Clearly labeled synthetic walkthroughs and edge-case demos.
- **No determinations or submissions:** Prominent non-dismissible disclaimer states Civic Help Setu does not certify buildings safe/compliant/unsafe, does not issue official determinations, and does not submit government applications, complaints, or RTI requests.
- **Fees & SLAs:** Explicitly left `null` (not invented) where unverified verbatim for local bodies.

## Automated Verification Commands
```bash
npx vitest run src/features/buildingOccupancyFireComplianceNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/buildingOccupancyFireComplianceNavigator src/learn/routes/building-occupancy-fire-compliance-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/buildingOccupancyFireComplianceNavigator src/learn/routes/building-occupancy-fire-compliance-navigator.js
npm run build
```

## Manual Verification Notes
1. Open `/learn/building-occupancy-fire-compliance-navigator` and confirm the header, non-dismissible disclaimer, and emergency-first banner (`101`/`112`) render with zero console errors.
2. Check an emergency trigger checkbox and verify the urgent `role="alert"` banner with `tel:101` and `tel:112` links appears immediately.
3. Change Jurisdiction, Occupancy, Height Band (including `unsure`), and Building Use; confirm the 5-step `Explainable Decision Path` and `Uncertainty & Scope Boundaries` update immediately.
4. Click **Illustrative Case: Part-OC Occupied, Final Fire NOC Missing**, switch to **Cross-Check & Conflicts**, update a conflict review status to `resolved_by_official_record` with a short (<10 char) note (verify inline validation blocks it), then save with a 10+ character note containing a fake phone/NOC ID and confirm auto-redaction.
5. Switch to **Unverified Notes**, save a factual note with a fake phone number, verify the `UNVERIFIED USER NOTE` badge and `[REDACTED_PHONE]` masking, and confirm it stays visually separated from Official References.
6. Switch to **Sources & Freshness**, filter by `outdated`, `conflicting`, `unavailable`, and `illustrative_edge_case`; enter a non-matching query to confirm the `EmptyState` and **Reset filters** action.
7. Switch to **Audit History** and confirm chronological redacted entries for previous actions.
8. Toggle **Session-only privacy mode** and confirm `localStorage` entry `chs_building_occupancy_fire_navigator_v1` is cleared; test **Export Brief (.txt)**, **Export JSON**, **Export CSV**, language switch (`हिन्दी` / `English`), keyboard tab navigation (`ArrowRight`/`ArrowLeft`/`Home`/`End`), and **Clear Local Data**.
9. Corrupt `localStorage.setItem('chs_building_occupancy_fire_navigator_v1', '{bad')`, reload, and verify `ErrorState` renders with a working **Reset Local Workspace** recovery action.
