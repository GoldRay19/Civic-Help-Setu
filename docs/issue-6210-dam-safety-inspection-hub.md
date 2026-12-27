# Public Dam Safety Inspection Notice & Downstream Preparedness Hub

Issue: `#6210`  
Route: `/learn/dam-safety-inspection-hub` (auto-discovered via `src/learn/routes/dam-safety-inspection-hub.js`)  
Feature directory: `src/features/damSafetyInspectionHub/`

## Overview

A verified-format public directory and downstream preparedness workspace for dam safety inspection notices, routine maintenance advisories, separated emergency warnings, official flood bulletins, plain-language glossary terms, and printable emergency information cards.

No existing application files (`src/App.jsx`, `Navbar.jsx`, etc.) were modified; routing is registered via the repository's auto-discovered `src/learn/routes/` pattern.

## Data Provenance & Separation

Every record in `src/features/damSafetyInspectionHub/catalog.js` strictly separates:

1. **`sourceRecord` (Authoritative Fields):**
   - `damId` (unique identifier used for indexing and conflict detection)
   - `damName`, `authority`, `riverBasin`, `district`, `state`, `jurisdiction`
   - `approvalStatus` & `publicReleaseApproved` (public-release gate)
   - `noticeCategory` (`routine_maintenance` vs `emergency_warning`)
   - `status` (`active`, `scheduled`, `corrected`, `superseded`, `withdrawn`)
   - Explicit dates: `inspectionDate`, `noticeDate`, `effectiveDate`, `publicationDate`, `lastVerifiedDate`, `nextScheduledReviewDate`
   - `sourceName`, `sourceUrl`, `sourceStatus` (`available` | `unavailable`), `officialBulletin`
   - `approvedSummary`, `supersedesNoticeId`, `supersededByNoticeId`, `withdrawalReason`, `revisionHistory[]`
2. **`editorialExplanation` (Plain-Language Context):**
   - Localized context explaining duplicate dam names, multi-state basin coordination, conflict warnings, and staleness — always rendered with an explicit *"Editorial explanation (not an official order)"* label.

> **Illustrative Reference Data Notice:** Dam names, notice IDs, schedules, and dates in `catalog.js` are illustrative demonstration records. Official portal links point to real HTTPS government domains already referenced in this repository (`cwc.gov.in`, `jalshakti-dowr.gov.in`, `ndma.gov.in`, `sachet.ndma.gov.in`, `112.gov.in`, `pgportal.gov.in`, `wrd.maharashtra.gov.in`, `waterresources.karnataka.gov.in`, `irrigation.up.gov.in`, `irrigation.punjab.gov.in`).

## Privacy & Operational Security Safeguards

Enforced in `src/features/damSafetyInspectionHub/privacy.js`:

- **Public-Release Gate:** `filterPubliclyApprovedNotices` excludes any record where `publicReleaseApproved !== true` or `approvalStatus !== 'approved_for_public_release'`.
- **Operational Vulnerability Redaction:** Strips control-system credentials (`SCADA`/`PLC`/`RTU`), seepage/foundation coordinates, failure/breach thresholds, internal defect IDs, security blind spots, and restricted infrastructure notes.
- **PII Redaction:** Strips Aadhaar, PAN, emails, 10-digit personal mobile numbers, and vehicle plates on import and in device-local editorial review notes.
- **HTTPS Official URL Guard:** Delegates to `safeHttpUrl` and enforces `https:` with valid dot-separated hostnames (blocking `http:`, `javascript:`, `data:`, credentials, and malformed hosts).
- **Public Helpline Allowlist:** Allows only short public emergency/control-room numbers (3–6 digits such as `112`, `1070`, `1077`) or `1800` toll-free numbers.
- **Zero Unsafe DOM/HTML:** Plain React rendering only — no `dangerouslySetInnerHTML`, `innerHTML`, or `document.write()`.

## Configuration & Source Updates

`DamSafetyHub` accepts optional props for deterministic testing, custom feeds, and review configuration:

- `initialNotices`: array of raw or normalized records (filtered through `filterPubliclyApprovedNotices`)
- `initialReferenceDate`: ISO `YYYY-MM-DD` date for deterministic staleness evaluation (default: `2026-12-27`)
- `staleThresholds`: `{ routine_maintenance: 30, emergency_warning: 3 }` (days before marking stale)
- `initialLanguage`: `'en'` | `'hi'`
- `loadNoticesFn`: async loader supporting retry & failure recovery

### Maintainer Source Update & Manual Review Checklist

Before adding or updating a notice record:

1. **Verify authorization:** Confirm `approvalStatus === 'approved_for_public_release'` and `publicReleaseApproved === true` from the issuing authority's official release.
2. **Assign unique `damId`:** Never rely on `damName` alone — duplicate names exist across districts and states (tested with `DAM-MH-KRI-101` vs `DAM-KA-KRI-204`).
3. **Tag multi-state basins accurately:** Populate `riverBasin`, `district`, and `state` so multi-state basin coordination notes trigger automatically.
4. **Preserve revision history:** When correcting, replacing, or withdrawing a notice, link `supersedesNoticeId` / `supersededByNoticeId`, record `previousSourceUrl` → `newSourceUrl`, and retain withdrawn records with `withdrawalReason` rather than deleting them silently.
5. **Confirm official HTTPS URLs & dates:** Verify `effectiveDate`, `publicationDate`, `lastVerifiedDate`, and `officialBulletin.status` (`available` vs `unavailable`).
6. **Check sensitive details:** Ensure no operational vulnerabilities, restricted engineering coordinates, or personal identifiers are present.
7. **Run automated checks:**
   ```bash
   npx vitest run src/features/damSafetyInspectionHub src/learn/LearnRoutes.test.jsx
   npx eslint src/features/damSafetyInspectionHub src/learn/routes/dam-safety-inspection-hub.js
   npm run lint:security
   npm run build
   ```
