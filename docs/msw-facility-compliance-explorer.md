# Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer

Issue: `#5234`  
Routes: `/msw-facility-compliance`, `/msw-facility-compliance-explorer`, `/services/msw-facility-compliance-explorer`, `/learn/msw-facility-compliance-explorer`  
API Endpoint: `/api/msw-facility-compliance`  
Feature Module: `src/features/mswFacilityComplianceExplorer/`

---

## 1. Scope & Competent Authorities

This explorer indexes disclosed capacity figures, operating notices (CTO/CTE/SWM Authorisation), environmental monitoring readings (leachate BOD/COD/flow, stack particulate matter, OCEMS), and corrective action orders/referrals across Indian municipal solid waste (MSW) processing facilities.

- **Municipal Urban Local Bodies (ULBs)** publish waste intake, processing throughput, and facility contract operations.
- **State Pollution Control Boards (SPCBs) / PCCs** issue Consent to Establish / Operate (CTO), SWM Rules 2016 Form II Authorisations, inspection reports, and show-cause/remediation directions.
- **Central Pollution Control Board (CPCB)** & **MoEFCC / MoHUA** maintain national SWM Rules 2016 standards and Form IV annual compliance aggregations.
- **National Green Tribunal (NGT) / Courts** issue monitoring and remediation orders on referred matters.

**Platform Non-Government Boundary:** Civic Help Setu is not a government portal. It does not fabricate official records, grant or revoke approvals, determine legal compliance/eligibility, or submit official complaints unless a verified external integration exists (none is implied here). Missing disclosures are explicitly marked `missing_disclosure` (`isViolation: false`) and are **never** treated as violations.

---

## 2. Data Ownership & Source-Review Cadence

| Data Layer | Owner | Review Cadence | Storage Scope |
| --- | --- | --- | --- |
| Official Disclosed Records (`official_information`) | Municipal SWM cell / SPCB / CPCB primary portal cited in `sourceUrl` | Every **90 days** (`DEFAULT_STALE_AFTER_DAYS = 90`); records older than 90 days since `lastVerifiedDate` are flagged `stale` | Catalog snapshot + server read-only projection |
| Explanatory Regulatory Guidance (`explanatory_guidance`) | Civic Help Setu environmental content maintainers | Reviewed against statutory amendments (SWM Rules 2016 & updates) | Static catalog metadata |
| Unverified Community Observations (`unverified_community_observation`) | Submitting resident/contributor (PII-scrubbed, pseudonymous) | Triaged by authorised moderators; never merged into official totals | Separate moderation queue (`stateStore.observations`) |
| Personal Checklists, Reminders & Evidence Metadata | Local device user | Retained only when local consent is enabled under `chs_msw_facility_compliance_v1`; clearable anytime | Browser `localStorage` only (zero raw file bytes) |

---

## 3. Unit Normalisation, Planned vs Measured Separation & Time-Series Comparability

- **Supported Conversions (`unitAndPeriodNormalizer.js`):**
  - Solid waste mass rates (`TPD`, `kg/day`, `MT/month`, `MT/year` / `TPA`) normalise to canonical `TPD` using exact period day lengths (e.g., 28 days in `2026-02`, 29 days in `2024-02`, 30 days in `2026-11`, 365/366 days in annual/FY returns).
  - Power (`kW` <-> `MW`), liquid leachate flow (`L/day`, `m3/day`, `kLD`), aqueous concentrations (`mg/L`, `ppm`), and air emissions (`ug/m3`, `mg/Nm3`) normalise strictly within matching dimensions.
  - Cross-dimension conversions (e.g., `TPD` -> `mg/L` or `MW`) fail explicitly with `INCOMPATIBLE_UNIT_DIMENSION`.
- **Planned vs Measured Separation:** Every metric explicitly declares `valueKind` (`planned` | `measured` | `statutory_threshold`). Planned capacities and measured throughput never share a single aggregate figure.
- **Time-Series Comparability:** `buildComparableTimeSeries` & `evaluatePairComparability` surface cadence mismatches (`monthly` vs `quarterly` vs `annual`), month-length differences, partial windows, and reporting gaps without interpolating missing figures as zero or violations.

---

## 4. Moderation Responsibilities, Privacy & Security Controls

- **Server-Side Authorisation (`api/_lib/handlers/msw-facility-compliance.js`):**
  - `GET /api/msw-facility-compliance/moderation` and `POST /api/msw-facility-compliance/moderation/decision` require a verified active Clerk JWT (`401` if absent/invalid), moderator/admin role derived solely from Clerk `publicMetadata` (`403` otherwise), and jurisdiction scope matching (`403` on cross-jurisdiction edits).
  - Public endpoints enforce rate limiting (`20 req/min/IP`), single-flight deduplication, optimistic concurrency (`expectedRevision`, `409` on stale revision), PII rejection (`400`), upload validation (`PDF/JPEG/PNG <= 5 MB` with magic-byte checks), and suppression of pending community counts below threshold (`5`).
- **Auditability & Version History:**
  - Amendments, referrals, follow-ups, and superseding notices link via typed edges (`amends`, `supersedes`, `superseded_by`, `refers_to`, `follow_up_to`, `corrective_action_for`, `monitored_under`) with cycle detection and preserved `versionHistory[]`.
  - Moderation transitions append to an immutable `auditHistory` and `auditLog` and never silently alter official records.

---

## 5. Known Limitations

1. Reference records in `catalog.js` are structured illustrative records anchored to real CPCB/SPCB/ULB portal domains; users must click through primary `sourceUrl` links for live statutory verification.
2. Evidence upload validation checks MIME type, extension, size, filename PII, and header magic bytes locally without running full server-side AV scanning or optical PDF/OCR parsing.
3. Server API state uses an in-process store mounted through `api/[...path].js`; persistent multi-instance cloud persistence requires connecting a configured Firestore Admin store when deployed.

---

## 6. Migration & Rollback Steps

### Migration (Rolling Forward)
1. Deploy branch changes (`src/features/mswFacilityComplianceExplorer/`, `src/pages/MswFacilityComplianceExplorerPage.jsx`, `src/learn/routes/msw-facility-compliance-explorer.js`, `api/_lib/handlers/msw-facility-compliance.js`, and route/storage registrations).
2. Browser storage schema is versioned at `schemaVersion: "1.0.0"` under `chs_msw_facility_compliance_v1`; incompatible legacy payloads cleanly fall back to empty state without crashing.
3. Configure `CLERK_SECRET_KEY` and assign `publicMetadata.role = "admin"` (or `moderationRole = "reviewer"`) plus `publicMetadata.jurisdiction` for regional moderators.

### Rollback
1. Remove the route entries from `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, `src/utils/diagnostics.js`, and `src/learn/routes/msw-facility-compliance-explorer.js`.
2. Unmount `"msw-facility-compliance"` in `api/[...path].js` while keeping `chs_msw_facility_compliance_v1` listed in `STORAGE_INVENTORY_ALLOWLIST` during transition so existing browser consent-withdrawal purges continue to clean up saved user drafts safely.
3. No destructive database migration or schema alteration is required because official records remain read-only reference snapshots and moderation queues are isolated.
