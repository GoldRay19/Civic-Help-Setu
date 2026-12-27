# Official Portal Outage Notice and Alternate Service Channel Directory (#6135)

## Overview

Provides a citizen-facing, source-attributed directory for reviewing official portal outage notices, maintenance windows, and authorized alternate service channels across India without fabricating live status, deadlines, fees, approvals, or contacts.

Civic Help Setu is an independent civic-information platform. This feature does **not** perform automated probing of government portals, does **not** represent itself as a government authority, and keeps user-entered preparation notes strictly separated from official published notices.

## Routes & Discoverability

- `/portal-outage-directory` (primary)
- `/alternate-service-channels` (alias)
- Linked from `ApplicationChannelDirectory` on `/services` (`src/components/services/ApplicationChannelDirectory.jsx`)
- Listed in `Navbar.jsx` search/navigation items
- Distinct from:
  - `/status` & `/service-status` (`ServiceAvailabilityStatusPage.jsx`), which tracks Civic Help Setu's *own platform SLO* telemetry.
  - `/portal-monitor` (`PortalChangeMonitorWorkspace.jsx`), which tracks maintainer HTTP/redirect link checks.

## Module Structure

- `src/features/portalOutageDirectory/catalog.js` — Jurisdiction taxonomy (`national`, `state`, `district`, `municipal`, `agency`), verification status definitions, channel types, plain-language glossary, guided citizen journey steps, required/optional evidence checklist, multilingual-ready message bundles (`en`, `hi`, `bn`, `ta` with English fallback), and grounded illustrative reference records.
- `src/features/portalOutageDirectory/privacy.js` — PII/credential detector and redactor (passwords, OTPs, Aadhaar/PAN-like numbers, bank accounts, IFSC, phone numbers, emails).
- `src/features/portalOutageDirectory/engine.js` — Validation, jurisdiction-aware duplicate detection, freshness/staleness expiry, conflict/incomplete/unavailable/superseded flagging, versioned amendment history, append-only redacted audit log, permission enforcement, local draft recovery, and plain-text printable summary builder.
- `src/features/portalOutageDirectory/PortalOutageDirectoryWorkspace.jsx` — Accessible, responsive, low-bandwidth React workspace page with keyboard-navigable tabs, filters, glossary, guided checklist, draft recovery, reviewer validation/audit panel, and loading/empty/offline/retry/error states.
- `src/features/portalOutageDirectory/workspace.css` — High-contrast, responsive, and `@media print` stylesheet.

## Reused Existing Modules

- `src/services/civicServiceOutageDirectoryService.js`: `isValidOfficialUrl`, `OUTAGE_SERVICE_DISCLAIMER`, `INCIDENT_TIER`, `INCIDENT_STATUS`
- `src/services/serviceAvailabilityNoticeService.js`: `formatNoticeTime`, `NOTICE_TIME_ZONE`, `NOTICE_TIME_ZONE_LABEL`
- `src/services/accessControl.js`: `can`, `requirePermission`, `actorLabel` (reuses `availabilityNotices.manage`)
- `src/utils/safeContent.js`: `sanitizePlainText`, `safeHttpUrl`, `safeTelHref`
- `src/utils/printHtml.js`: `fillTextPrintWindow`, `PETITION_PRINT_BODY_STYLE`
- `src/components/common/StandardPageHeader.jsx`, `src/components/services/PlatformGuidanceNotice.jsx`
- `src/context/AuthContext.jsx`, `src/context/NetworkContext.jsx`, `src/context/LanguageContext.jsx`

## Source Verification & Maintenance Rules

1. **Official domains only for verified claims**: `isValidOfficialUrl()` accepts HTTPS URLs on `.gov.in`, `.nic.in`, `.gov`, `.tnega.org`, or `.org.in`. Third-party domains and non-HTTPS links cannot be published as `verified` or used as alternate portal links.
2. **Ground seeded records honestly**: All initial records carry `isReferenceSample: true` and link exclusively to official domains already referenced in this repository. Never fabricate live downtime, extensions, fees, or phone numbers.
3. **Preserve version lineage**: Use `amendDirectoryRecord()` rather than overwriting published entries. Prior versions are marked `superseded` with `supersededById` and recorded in `versionHistory` and the audit log.
4. **Freshness expiry**: Records whose `lastVerifiedAt` exceeds `ttlDays` (default 14 days) are automatically flagged `stale` and mapped to `INCIDENT_STATUS.STALE_EXPIRED`.
5. **Privacy & data minimization**: Do not collect passwords, OTPs, full identity numbers, bank credentials, or document uploads. Never commit real personal data in fixtures or tests.
6. **Dependencies**: No new npm dependencies were added.

## Testing

Run targeted tests:

```bash
npx vitest run src/features/portalOutageDirectory/ src/components/RouteMetadata.test.js src/components/Navbar.test.jsx src/pages/Services.test.jsx src/services/civicServiceOutageDirectoryService.test.js
```
