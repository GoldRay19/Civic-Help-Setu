# Government Hostel Occupancy Rule, Warden Contact and Inspection Disclosure Explorer (#6235)

Route: `/learn/government-hostel-occupancy-explorer`

Auto-discovered via [government-hostel-occupancy-explorer.js](../src/learn/routes/government-hostel-occupancy-explorer.js), keeping shared routing and navigation files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `locales/*.json`) untouched.

## Scope & Informational Notice

This tool is a **public informational reference** for government-run student and worker hostels in India. It does **not** submit hostel applications, confirm live bed availability, predict admission outcomes, adjudicate complaints, or publish private resident records.

## Data Provenance & Authoritative Source Registry

All records live in [data.js](../src/features/governmentHostelOccupancyExplorer/data.js). Every substantive government-facing claim references an explicit `sourceId` in `SOURCES` with:

- `jurisdiction`
- `url` (validated at render time via `safeHttpUrl`)
- `publicationDate`
- `effectiveDate`
- `lastVerifiedDate`
- `version`
- `status` (`verified` | `stale` | `superseded` | `unavailable`)
- `linkHealth` (`reachable` | `broken` | `missing`)

| Source ID | Publisher | Jurisdiction | Status | Last Verified |
| --- | --- | --- | --- | --- |
| `src-mosje-main` | Department of Social Justice & Empowerment | Central / All India | verified | `2026-12-26` |
| `src-pib-pmajay` | Press Information Bureau | Central / All India | verified | `2026-12-20` |
| `src-mwcd-sakhi` | Ministry of Women & Child Development | Central / All India | verified | `2026-12-26` |
| `src-mota-main` | Ministry of Tribal Affairs | Central / All India | verified | `2026-12-18` |
| `src-nests-emrs` | NESTS (MoTA) | Central / All India | verified | `2026-12-22` |
| `src-mh-hmas` | Social Justice & Special Assistance, Maharashtra | Maharashtra | verified | `2026-12-24` |
| `src-mh-mahadbt` | Government of Maharashtra | Maharashtra | verified | `2026-12-20` |
| `src-mh-mahadbt2` | Government of Maharashtra | Maharashtra | verified | `2026-12-20` |
| `src-ka-swd` | Social Welfare Department, Karnataka | Karnataka | verified | `2026-12-21` |
| `src-ka-shp` | BCWD, Karnataka | Karnataka | **stale (>90d)** | `2026-08-12` |
| `src-ka-swdhmis` | Social Welfare Department, Karnataka | Karnataka | **stale (>90d)** | `2026-09-01` |
| `src-tn-nallosai` | Adi Dravidar & Tribal Welfare, Tamil Nadu | Tamil Nadu | verified | `2026-12-23` |
| `src-tn-adw` | Directorate of Adi Dravidar Welfare, Tamil Nadu | Tamil Nadu | verified | `2026-12-23` |
| `src-tn-bcmbc` | BC, MBC & Minorities Welfare, Tamil Nadu | Tamil Nadu | verified | `2026-12-19` |
| `src-moma-main` | Ministry of Minority Affairs | Central / All India | verified | `2026-12-18` |
| `src-nsp` | MeitY (National Scholarship Portal) | Central / All India | verified | `2026-12-26` |
| `src-cpgrams` | DARPG (`pgportal.gov.in`) | Central / All India | verified | `2026-12-26` |
| `src-darpg` | DARPG | Central / All India | verified | `2026-12-26` |
| `src-india-gov-states` | NIC (`india.gov.in`) | Central / All India | verified | `2026-12-25` |
| `src-legacy-bjrcy` | Legacy HTTP-only BJRCY circular | Central / All India | **superseded / broken** | `2025-11-10` |
| `src-unavailable-district-audit` | District-level audit registers | Central / All India | **unavailable** | `2026-12-26` |

## Privacy & Resident-Record Exclusion Policy

- Dataset entries never store `residentName`, `residentNames`, `roomNumber`, `roomNumbers`, `bedNumber`, `personalSchedule`, `mobileNumber`, `personalEmail`, or `aadhaar`.
- `validatePublicHostelDataset()` enforces both structural key checks and regex scanning during unit tests.
- The checklist note field runs exclusively in client memory (no server calls, no `localStorage`) and scans input for room numbers, phone numbers, emails, 12-digit IDs, PAN-like identifiers, named resident references, and personal schedules, offering one-click redaction.

## Editorial Review & Maintenance Procedures

1. **Quarterly freshness check (90-day threshold):** Any source with `lastVerifiedDate` older than 90 days is automatically flagged `stale` by `evaluateSourceHealth()` in [engine.js](../src/features/governmentHostelOccupancyExplorer/engine.js).
2. **Updating a source or rule:**
   - Open the official `.gov.in` / `.nic.in` / `.mahait.org` portal in a browser and confirm the document/portal is live.
   - Never delete superseded circulars silently: mark the older entry `status: 'superseded'`, set `supersededBy` to the new source ID, and add an entry to `RULE_REVISION_TIMELINE`.
   - Update `publicationDate`, `effectiveDate`, `lastVerifiedDate`, and `version` with actual verified dates only.
   - Flag broken or HTTP-only URLs with `linkHealth: 'broken'` and unavailable district-held reports with `status: 'unavailable'`.
   - Never add personal warden mobile numbers, private emails, or unverified room counts/vacancies.
3. **Verifying changes:**
   - `npx vitest run src/features/governmentHostelOccupancyExplorer/ src/learn/LearnRoutes.test.jsx`
   - `npx eslint src/features/governmentHostelOccupancyExplorer src/learn/routes/government-hostel-occupancy-explorer.js`
   - `npm run lint:security`
   - `npm run build`
