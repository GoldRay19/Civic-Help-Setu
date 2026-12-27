# Government Museum Collection Access, Reproduction Permission and Research Request Navigator

Issue: `#6213`  
Route: `/learn/government-museum-collection-access-navigator` (auto-discovered via `src/learn/routes/government-museum-collection-access-navigator.js`)  
Feature directory: `src/features/museumCollectionNavigator/`

## Overview & Scope

This navigator helps students, independent researchers, and citizens compare collection access, reading-room, reproduction permission, and research appointment procedures across multiple Indian public museums and archival institutions — without fabricating fees, contacts, availability, or live government statuses.

## Architecture & Source Separation

| File | Responsibility |
| --- | --- |
| `src/learn/routes/government-museum-collection-access-navigator.js` | Zero-conflict auto-discovered Learn route entry |
| `src/features/museumCollectionNavigator/schemas.js` | Explicit provenance validator (`jurisdiction`, `sourceUrl`, `effectiveDate`, `publicationDate`, `lastVerifiedDate`), strict UTC date boundary freshness engine, restricted-location/vault disclosure guard, PII redaction, CSV formula neutralization, and acknowledgement reference validator |
| `src/features/museumCollectionNavigator/sourceRecords.js` | Authoritative source records **only** — completely separated from editorial explanations. Includes Central Ministry of Culture museums, State Government museum (`Government Museum, Chennai`), National Archives of India (`Public Records Rules, 1997`), superseded record pair, stale verification record, broken-link flag, and illustrative suspension check slot |
| `src/features/museumCollectionNavigator/editorialGuides.js` | Plain-language editorial explanations marked `authorType: 'editorial_summary'`, keyed by source record ID, reusing `REPRODUCTION_DISCLAIMER` and `REPRODUCTION_USE_DISTINCTIONS` from `src/services/issue3387MuseumArchiveReproductionService.js` |
| `src/features/museumCollectionNavigator/navigatorEngine.js` | Multi-facet filtering, cross-institution policy diff, research/reproduction checklist builder, user-entered acknowledgement stage tracker, structured metadata error correction report builder, printable preparation sheet builder, formula-safe CSV export, and injectable async loader supporting `ready`, `empty`, `error`, `stale`, and `unavailable` states |
| `src/features/museumCollectionNavigator/storage.js` | SSR-safe `localStorage` persistence under `civicbridge_museum_collection_navigator_v1` with automatic sanitization and PII redaction |
| `src/features/museumCollectionNavigator/MuseumCollectionNavigator.jsx` | Accessible responsive tabbed UI reusing `SourceCard`, `safeHttpUrl`, and `formatVerificationDate` |
| `src/features/museumCollectionNavigator/navigator.css` | Mobile-first responsive CSS using repository theme variables, 44px touch targets, reduced-motion compliance, and `@media print` sheet layout |

## Data Provenance & Manual Review Responsibilities

Every source record in `sourceRecords.js` MUST carry explicit fields:
- `jurisdiction`: `{ level: 'central' | 'state', region, governingAuthority }`
- `sourceUrl`: valid HTTPS/HTTP official URL (no embedded credentials, no unsafe protocols)
- `effectiveDate`, `publicationDate`, `lastVerifiedDate`: strict `YYYY-MM-DD` or `null` when genuinely unpublished
- `verificationStatus`: `'verified' | 'stale' | 'pending_verification' | 'superseded' | 'unavailable'`
- `linkStatus`: `'reachable' | 'broken' | 'redirect_unverified' | 'not_published'`
- `contactVerification`: `{ status: 'current' | 'outdated' | 'unverified', note }`
- `supersededBy`: pointer to replacement record (`{ recordId, label, effectiveDate }`) when archived

### Freshness Thresholds (UTC Day Boundaries)
- **0–90 days:** `fresh` (Recently Verified)
- **91–180 days:** `aging` (Review Recommended)
- **181–365 days:** `stale` (Manual Re-check Due)
- **> 365 days:** `critical_stale` (Critically Stale)
- **Missing or future `lastVerifiedDate`:** flagged explicitly as `unverified` or `invalid_future_verification`

### No Fabrication Policy
- Fee schedules where exact gazette amounts have not been verified directly are marked `status: 'refer_to_source'` or `'schedule_not_online'` with `items: []` and never display invented rupee amounts.
- Direct personal phone numbers and email addresses are omitted; users are linked to official institutional portals.
- Temporary suspension notice slots are clearly labeled when illustrative and never claim live closure status.

## Privacy & Security Safeguards

- `assertNoRestrictedLocationDisclosure` rejects vault, reserve bay, rack, shelf, cabinet, alarm zone, security code, keyholder, donor contact, and unpublished accession fields or text patterns.
- `redactSensitiveText` strips emails, Indian mobile numbers, Aadhaar-like 12-digit numbers, PAN numbers, and suspected storage location tokens from user-entered notes, correction drafts, and exports.
- Application stage tracking is strictly device-local from user-entered acknowledgement references (`trackingBasis: 'user_entered_only'`, `serverVerified: false`).
- All CSV exports pass through `neutralizeCsvCell` to block spreadsheet formula injection.
- Zero `dangerouslySetInnerHTML`, `innerHTML`, or `document.write` usage; printable sheets use native `window.print()` with `@media print`.

## Maintainer Update & Verification Workflow

1. Check each institution's official portal for updated circulars, contact changes, reading-room suspensions, and fee notifications.
2. When replacing a policy record, keep the older record with `verificationStatus: 'superseded'` and set `supersededBy` to the new record's ID and effective date.
3. Never delete explicit date fields; use `null` if a date is genuinely unpublished.
4. Flag unreachable application links as `linkStatus: 'broken'` and outdated contacts as `contactVerification.status: 'outdated'`.
5. Run automated verification before merging:

```bash
npx vitest run src/features/museumCollectionNavigator src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/museumCollectionNavigator src/learn/routes/government-museum-collection-access-navigator.js
npm run build
```
