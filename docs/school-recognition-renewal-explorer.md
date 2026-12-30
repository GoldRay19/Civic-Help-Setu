# Public Government School Recognition Renewal & Inspection Record Version Explorer (`#5620`)

## Overview

- **Issue**: `#5620` — `[NSOC26][level3][feature] Public Government School Recognition Renewal and Inspection Record Version Explorer`
- **Route**: `/learn/school-recognition-renewal-explorer`
- **Auto-discovery file**: [`src/learn/routes/school-recognition-renewal-explorer.js`](../src/learn/routes/school-recognition-renewal-explorer.js) (loaded automatically by `src/learn/LearnRoutes.jsx`; zero edits to `App.jsx` or shared registries)
- **Feature directory**: [`src/features/schoolRecognitionExplorer/`](../src/features/schoolRecognitionExplorer/)

This module provides a versioned, privacy-by-design explorer linking public government school recognition orders, renewal conditions notices, inspection summaries, and official status changes — distinguishing current vs historical versions, linking every rule/status to an official source URL and review date, flagging stale/conflicting/unavailable/missing updates explicitly, and keeping user-submitted observations strictly separated from authority-published records.

## Out of Scope

- Civic Help Setu **does not** decide legal rights, resolve statutory disputes, certify school compliance, or submit official recognition/renewal applications automatically.
- Bundled facility and order snapshots carry `dataOrigin: 'illustrative_sample'` with masked codes (`SCH-MH-PUN-01`, etc.) anchored to real Indian public education portals (`.gov.in` / `.nic.in`). No live portal scraping occurs.

## Reuse Without Duplication

| Existing Shared Asset | How It Is Reused |
| --- | --- |
| `src/components/common/StandardPageHeader.jsx` | Unified breadcrumbs, single `<h1>`, eyebrow, scope warning badge, and toolbar slot. |
| `src/components/common/AsyncStatePanel.jsx` | Accessible `EmptyState` panel for zero-match filter states. |
| `src/services/sourceVerificationService.js` | `formatVerificationDate` for deterministic UTC review dates. |
| `src/services/accessControl.js` | `getCurrentActor`, `subscribeActor`, and `roleOf` for role-aware editorial review gating. |
| `src/services/asyncRetryPolicyService.js` | `sanitizeErrorMessage` for safe storage error notices. |
| `src/utils/dataMinimization.js` | `minimizeForExternal`, `redactPersonalData`, and `redactSecrets` for PII/secret redaction. |
| `src/utils/safeContent.js` | `sanitizePlainText` and `safeHttpUrl` for plain-text safety and link validation. |

## Data Model (`schemas.js`, v1.0.0)

| Entity | Role | Key Fields |
| --- | --- | --- |
| **Authority** | Statutory department, board, or district desk publishing orders/inspections | `id`, `name`, `shortName`, `tier`, `jurisdictionId`, `statutoryRole`, `portalUrl`, `reviewedAt` |
| **Jurisdiction** | Strict hierarchy (`union` → `state` → `district` → `block_or_zone`) preventing silent cross-authority mixing | `id`, `name`, `level`, `stateCode`, `stateName`, `districtName`, `blockOrZoneName`, `parentJurisdictionId` |
| **Programme / Facility** | Masked public school or programme record linked across orders and inspections | `id`, `maskedCode`, `displayName`, `facilityType`, `programmes`, `jurisdictionId`, `authorityId`, `dataOrigin` |
| **Document** | Versioned recognition order, renewal conditions notice, inspection summary, or official status change order | `id`, `lineageId`, `version`, `previousVersionId`, `supersedesId`, `supersededById`, `documentType`, `statusCode`, `explicitState`, `isCurrent`, `effectiveFrom`, `effectiveTo`, `publishedAt`, `retrievedAt`, `reviewedAt`, `retrievalState`, `sourceUrl`, `conditions`, `rulesReferenced`, `inspectionSummary`, `withdrawnReason`, `contentHash` |
| **Status** | Current or historical status directly linked to its governing document, source URL, and review date | `id`, `facilityId`, `authorityId`, `jurisdictionId`, `documentId`, `statusCode`, `explicitState`, `isCurrent`, `effectiveFrom`, `effectiveTo`, `sourceUrl`, `retrievedAt`, `reviewedAt`, `explanation` |
| **User Observation** *(separate layer)* | Unverified citizen observation kept strictly segregated from authority records | `id`, `facilityId`, `sourceLayer: 'user_observation'`, `verifiedByAuthority: false`, `observationType`, `submittedAt`, `summary`, `sensitiveContentRedacted`, `editorialStatus` |
| **Editorial Review Item** | Queue entry for human review of conflicts, sensitive content, legal ambiguity, staleness, or missing updates | `id`, `trigger`, `targetEntityType`, `targetId`, `status`, `createdAt`, `reviewedBy`, `reviewedAt`, `rationale` |

### Version Lineage & Content Fingerprints

- Orders sharing a `lineageId` are linked via `previousVersionId`, `supersedesId`, and `supersededById`. Prior orders are preserved immutably and marked `historical_superseded` (`isCurrent: false`).
- Each document carries a synchronous, SSR-safe deterministic fingerprint (`fnv-...`, clearly labeled as a deterministic integrity fingerprint rather than cryptographic SHA-256) computed over canonicalized non-volatile fields.

### Explicit Data & Freshness States

Explicit states always override calendar-age thresholds:

1. `withdrawn` — cancelled/withdrawn circular retained with `withdrawnReason`.
2. `unavailable` — unpublished or unreachable source; missing fields remain `null` and are excluded from numeric totals rather than coerced to `0`.
3. `conflicting` — disagreeing official records with overlapping effective dates surfaced side by side.
4. `historical_superseded` — older version superseded by a newer order in the same lineage.
5. `missing_update` — effective period lapsed with no linked renewal or revocation order (never inferred).
6. `incomplete` — missing metadata (e.g., `inspectionDate`, `safetyChecksComplete`, `sourceUrl`, `retrievedAt`, or `reviewedAt`).
7. `stale` — `> 180` days since last review/retrieval.
8. `aging` — `91–180` days since last review/retrieval.
9. `verified_current` — `<= 90` days and complete metadata with official HTTPS provenance.

## Source Ingestion & Validation Pipeline (`ingestion.js`)

1. **Privacy gate**: Blocks payloads containing forbidden personal-data keys (`aadhaar`, `pan`, `phone`, `email`, `studentName`, `teacherName`, `principalName`, `rollNumber`, `bankAccount`, `ifsc`, `upi`, `otp`, `password`, `token`, etc.) and redacts sensitive patterns from text fields.
2. **Date & schema validation**: Accepts ISO-8601 and `DD/MM/YYYY` strings; strictly rejects impossible calendar dates (e.g., `2026-02-30`), inverted effective periods, invalid versions, and out-of-scope decision claims.
3. **Official source URL check**: Requires `https://` on an official Indian domain (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`) unless marked `unavailable`/`missing_source`.
4. **Referential integrity**: Verifies `facilityId`, `authorityId`, and `jurisdictionId` exist.
5. **Deduplication**: Detects duplicates by content fingerprint, `id`, or `(lineageId, version)`.
6. **Conflict, staleness & missing-update detection**: Flags overlapping active orders with disagreeing `statusCode`, lapsed orders lacking superseding documents, and `>180d` records.
7. **Immutable updates & audit log**: `applyDocumentIngestion` returns a new state object, marks explicitly superseded lineage versions historical without deleting them, appends editorial triggers, and records an append-only `ingestionLog` entry.

## Editorial Update & Human Review Process

1. **Triggering**: Items enter the editorial review queue automatically from source conflicts (`conflict`), redacted/sensitive payloads (`sensitive_content`), legal/court-stay terms (`legal_ambiguity`), stale snapshots (`stale_record`), lapsed unrenewed orders (`missing_update`), or community discrepancy flags (`user_flag`).
2. **Role-aware gating**: Only actors with `roleOf(actor) === 'admin'` may transition review states (`pending_review` → `in_review` → `needs_clarification` / `escalated` / `approved_for_publication` / `rejected`) with a mandatory rationale (`>= 10` characters). Citizen/guest views are strictly read-only for editorial actions.
3. **Client-side boundary**: Browser-side checks protect against accidental UI misuse only. Shared multi-user publication happens via pull request reviewing `catalog.js`; production enforcement requires backend API / Firestore rules.
4. **Privacy-by-design storage & exports**: Local observations, preview ingestions, and review decisions live under `chs.school_recognition_explorer.v1` with a **Session-only mode** toggle (in-memory only), corrupt-JSON recovery, and a two-step **Delete Saved Local Data** dialog. JSON evidence bundles strip forbidden keys and segregate `separateUserObservationsUnverified`; CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Automated Verification

```bash
npx vitest run src/features/schoolRecognitionExplorer src/learn/LearnRoutes.test.jsx
npx eslint src/features/schoolRecognitionExplorer src/learn/routes/school-recognition-renewal-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/schoolRecognitionExplorer src/learn/routes/school-recognition-renewal-explorer.js
npm run build
```

## Manual Verification Checklist

- [ ] **Current vs historical**: Filter Maharashtra `SCH-MH-PUN-01` and verify `v1.0`/`v2.0` display as Historical/Superseded and `v3.0` displays as Current with official HTTPS source links and review dates.
- [ ] **Explicit edge states**: Inspect Karnataka (`conflicting` + `withdrawn`), Delhi (`stale` >180d), Tamil Nadu (`incomplete`), Uttar Pradesh (`missing_update`), and Odisha (`unavailable` — null fields excluded from totals).
- [ ] **Strict jurisdiction separation**: Confirm default multi-state view triggers the Cross-Authority Boundary Notice and filtering to one state removes it.
- [ ] **Version comparison & export**: Compare `MH v2.0 vs v3.0` and `KA State vs DEO Conflict`; verify added/removed conditions, conflict banner, JSON bundle preview digest, and CSV download.
- [ ] **Ingestion dry-run**: Test all 4 presets in Tab 4 (new version, duplicate skip, conflict warning, PII/non-gov rejection).
- [ ] **Privacy & review**: Submit an observation containing a dummy phone number (`9876543210`) and `writ petition`; verify redaction + escalation, read-only citizen review state, Hindi toggle, print view, and two-step Delete Saved Local Data dialog.
