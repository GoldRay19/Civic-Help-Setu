# Road Excavation Permission and Utility Restoration Coordination Explorer (`#6109`)

## Overview
- **Issue**: `#6109` — `[NSOC26][level3][feature] Road Excavation Permission and Utility Restoration Coordination Explorer`
- **Route**: `/learn/road-excavation-utility-restoration-explorer` (auto-discovered via [`src/learn/routes/road-excavation-utility-restoration-explorer.js`](../src/learn/routes/road-excavation-utility-restoration-explorer.js))
- **Feature Module**: [`src/features/roadExcavationUtilityExplorer/`](../src/features/roadExcavationUtilityExplorer/)
- **Schema Version**: `1.0.0`

## Relationship to Existing Repository Features (No Duplication)
Before implementation, related pages and utilities were inspected:
- `/roadworks` (`RoadworkNoticeboard`): Synthetic ward diversion schedules for travel notices. Updated with a discovery link to this explorer.
- `/learn/road-excavation-tracker` (`src/features/roadExcavation/`): Chennai & Mumbai municipal SOP/grievance directory with a private comparison checklist and `/api/road-excavation-tracker` directory review endpoint. Updated with a discovery link to this explorer.
- `/learn/road-cutting-utility-restoration` (`src/features/5557-road-cutting-utility-restoration/`): Lightweight single-page enquiry worksheet.
- `src/services/excavationPermitConflictService.js`: Pure geometric spatiotemporal overlap/clearance conflict engine (no UI).

This module adds a **distinct capability**: linking public excavation permits with utility owners, original & amended work periods, restoration obligations, amendment history, 5 separate jurisdiction rule tiers, duplicate/collision detection, reviewer triage with a hash-chained audit trail, and a guided 5-step citizen evidence journey with draft recovery and printable summary.

## Reused Shared Components & Services
- `StandardPageHeader` (`src/components/common/StandardPageHeader.jsx`)
- `EmptyState`, `ErrorState`, `LoadingState` (`src/components/common/AsyncStatePanel.jsx`)
- `canonicalStringify`, `sha256Hex` (`src/services/privacyIntegrityService.js`)
- `inspectStringForPII` (`src/services/piiLeakageGuardService.js`)
- `LanguageContext` (`src/context/LanguageContext.jsx`)

## Official Sources & Provenance Rules
Only authentic HTTPS `.gov.in` / `.nic.in` destinations already verified in the repository are linked:
- **National**: [MoRTH](https://morth.nic.in/), [MoHUA](https://mohua.gov.in/) (`publicationDate: null` where not confirmed on the landing portal)
- **Municipal — Mumbai (BMC)**: [Comprehensive Trench Policy Guidelines (p. 59)](https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59) (`publicationDate: 2023-05-18`), [RTI Complaint Procedure (p. 3)](https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3), [MyBMC Status Check](https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6)
- **Municipal — Chennai (GCC)**: [Road Cut Restoration SOP](https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf), [Register Complaint](https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do), [PGR Status Portal](https://erp.chennaicorporation.gov.in/pgr/)

All individual permit records in `catalog.js` are explicitly labelled `dataOrigin: 'illustrative_demo'` with synthetic IDs. No live status, deadlines, fees, approvals, or personal contacts are fabricated.

## Jurisdiction Tier Separation
Rules and notices are kept explicitly separate across five tiers:
1. `national` — Central policy frameworks (never issue local street permits)
2. `state` — State PWD / highway rules
3. `district` — District inter-agency coordination notices
4. `municipal` — City corporation permits, trench policies, and grievance channels
5. `agency` — Utility owner notices (water, sewerage, electricity, gas, telecom, stormwater)

`checkJurisdictionBoundaries()` flags cross-state mismatches and multi-tier series so citizens never mistake an agency or district sheet for a road owner's permit.

## Data Integrity, Amendment History & Audit Trail
- **Validation (`schema.js`)**: Rejects forbidden sensitive keys, invalid semver, unsafe/non-HTTPS URLs, malformed dates, and any `user_entered` record claiming `verificationStatus: 'verified'`.
- **Freshness (`engine.js`)**: Marks records `stale` after `90` days without verification, `review_due_soon` at `61–90` days, and explicitly surfaces `conflicting`, `incomplete`, `unavailable`, and `superseded` records.
- **Duplicates & Amendments (`engine.js`)**: `ingestRecordsBatch()` skips exact hash duplicates, rejects immutable version collisions and regressions, and archives superseded versions into `amendmentHistory[]`.
- **Reviewer Notes & Hash Chain**: Role preview fails closed to `public_viewer`. Transitions follow `ALLOWED_STATUS_TRANSITIONS`. Every accepted or denied action appends a PII-redacted entry to a SHA-256 hash-chained audit log verified by `verifyAuditChain()`.

## Privacy & Accessibility
- Automatic client-side redaction of Aadhaar, PAN, IFSC, UPI, emails, Indian phone numbers, credentials (`otp`, `password`, `pin`, `cvv`, `bearer`), long numeric IDs, and labeled names (`Resident:`, `Engineer:`, etc.).
- CSV export neutralizes spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON export excludes `user_entered` records.
- Draft recovery (`storage.js`) validates schema version, rejects forbidden keys, handles corrupt JSON gracefully, and falls back to in-memory storage when `localStorage` is unavailable or during SSR.
- Single `<h1>`, keyboard-navigable `role="tablist"` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `min-height: 44px` controls, dark/light high-contrast theme tokens, mobile card-stacked tables, Low-Bandwidth Mode toggle (respecting `navigator.connection.saveData`), `prefers-reduced-motion`, offline banner, loading/empty/error/retry states, English & unofficial Hindi starter labels, and `@media print` printable summary.

## Maintenance Cadence
1. Re-verify official `.gov.in` / `.nic.in` policy links and municipal SOPs every 90 days (contacts/grievance portals every 30 days).
2. Keep conflicting disclosures side-by-side until an official signed corrigendum or superseding permit is published.
3. Never overwrite prior permit versions in place — publish a higher semver so `amendmentHistory[]` remains auditable.
4. Keep personal data, credentials, and real citizen identifiers out of fixtures, logs, and reviewer notes.

## Verification Commands
```bash
npx vitest run src/features/roadExcavationUtilityExplorer/privacy.test.js src/features/roadExcavationUtilityExplorer/schemaAndEngine.test.js src/features/roadExcavationUtilityExplorer/RoadExcavationExplorer.ssr.test.jsx
npm run lint:security
npx eslint src/features/roadExcavationUtilityExplorer/ src/learn/routes/road-excavation-utility-restoration-explorer.js
npm run build
```
