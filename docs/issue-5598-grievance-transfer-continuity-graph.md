# Inter-Department Public Grievance Transfer & Ownership Continuity Graph (`#5598`)

- **Issue**: `#5598` — `[NSOC26][level3][feature] Inter-Department Public Grievance Transfer and Ownership Continuity Graph`
- **Route**: `/learn/grievance-transfer-continuity-graph` (auto-discovered via [`src/learn/routes/grievance-transfer-continuity-graph.js`](../src/learn/routes/grievance-transfer-continuity-graph.js); zero edits to `src/App.jsx`)
- **Feature Module**: [`src/features/grievanceTransferContinuityGraph/`](../src/features/grievanceTransferContinuityGraph/)
- **Schema Version**: `1.0.0`

## Purpose & Out-of-Scope Boundaries

Grievances transferred across departments often lose context, trigger repeated evidence requests, or leave complainants unsure which office currently holds response responsibility. This workspace provides a **user-maintained grievance reference continuity model** covering department mapping, transfer chronology, duplicate evidence request detection, response dependencies, and escalation guidance.

**Out of scope:**
- **No access to government case systems** (no live sync or API connection to CPGRAMS, Jan Sunwai, IPGRS, PGMS, Aaple Sarkar, or municipal portals).
- **No automatic government submissions.**
- **No legal determinations** or **claims of official endorsement.**
- **User-confirmed handoffs only:** every handoff edge requires an explicit ISO-8601 timestamp and `confirmedByUser: true` confirmation.

## Architecture & Module Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/grievance-transfer-continuity-graph.js` | Conflict-free auto-discovered Learn route entry |
| `src/features/grievanceTransferContinuityGraph/models.js` | Normalized entities, jurisdiction boundary checks, effective dates, provenance/data-state rules, handoff confirmation validator, and forbidden-claim guards |
| `src/features/grievanceTransferContinuityGraph/dataset.js` | Multi-jurisdiction normalized reference dataset covering current, conflicting, stale (>90d), unavailable-source, and ping-pong loop scenarios |
| `src/features/grievanceTransferContinuityGraph/ingestion.js` | Pure-JS FIPS 180-4 SHA-256 digests, schema/referential validation, duplicate detection, immutable version updates, and source-health monitoring |
| `src/features/grievanceTransferContinuityGraph/graphEngine.js` | Ownership continuity graph derivation, ping-pong loop detection, duplicate evidence request alerts, search/filters, user-confirmed handoff recorder, and per-claim provenance builder |
| `src/features/grievanceTransferContinuityGraph/governance.js` | Default PII scrubbing, alias validation, editorial review state machine for conflicts/stale/unavailable records, isolated community notes, and formula-safe CSV/JSON/text exports |
| `src/features/grievanceTransferContinuityGraph/storage.js` | SSR-safe browser `localStorage` persistence under `civicbridge_grievance_transfer_graph_v1` |
| `src/features/grievanceTransferContinuityGraph/GrievanceTransferContinuityGraph.jsx` | Accessible workspace with mobile responsiveness, low-bandwidth text-only mode, explicit conflict/stale/unavailable states, and provenance inspector |
| `src/features/grievanceTransferContinuityGraph/graph.css` | Theme-aware responsive styles with reduced-motion and low-bandwidth overrides |

## Normalized Data Schemas (`models.js`, v1.0.0)

| Entity | Key Fields & Relationships | Provenance & Versioning |
| --- | --- | --- |
| `jurisdictions` | `id`, `name`, `jurisdictionLevel`, `stateCode`, `district`, `zoneOrBlock`, `wardOrSubdivision`, deterministic `jurisdictionKey`, `boundaryPrecision` (`exact_boundary`, `cross_jurisdiction`, `overlapping_ambiguous`) | `official`, `lastVerifiedDate` |
| `departments` | `id`, `name`, `shortCode`, `tier`, `jurisdictionId` -> `jurisdictions`, `parentDepartmentId` -> `departments`, `slaDays`, HTTPS `portalUrl`, `escalationRole` | `official`, `lastVerifiedDate` |
| `documents` | `id`, `referenceCode`, `title`, `docType`, `jurisdictionId`, `departmentIds[]`, HTTPS `sourceUrl`, `effectiveFrom`, `effectiveTo`, `retrievedAt`, `sourceStatus` (`available`/`unavailable`), `unavailableReason`, SHA-256 `checksum` | `official`, `version`, immutable `versionHistory[]` |
| `evidenceCatalog` | `id`, `canonicalKey`, `label`, `category` | Normalized canonical evidence vocabulary for duplicate detection |
| `caseGraphs` | `id`, masked `caseReferenceAlias`, `jurisdictionId`, `handoffEdges[]` (timestamped `transferredAt`, `confirmedByUser: true`, `confirmedAt`, `fromDepartmentId`, `toDepartmentId`, `requestedEvidenceIds[]`, `sourceDocumentId`, `changeHistory[]`), `dependencies[]`, `escalationGuidance[]` | `official` / `derived`, `version`, `effectiveFrom`, `lastVerifiedDate` |
| `communityNotes` | `id`, `caseId`, `submittedAt`, `category`, scrubbed `note`, `editorialStatus` | `provenance: 'community'`, `verifiedOfficial: false` |
| `editorialReviews` | `id`, `targetId`, `targetType`, `issueCategory`, `status`, `reason`, append-only `auditTrail[]` | Tracks `open_conflict`, `stale_reverification_needed`, `unavailable_source_flagged`, `held_sensitive` |

## Layer Separation & Explicit Data States

1. **Official (`official`)**: Anchored to published HTTPS `.gov.in` / `.nic.in` portals and charters with retrieval timestamps and SHA-256 digests.
2. **Derived (`derived`)**: Deterministic ownership graph, duplicate evidence request alerts, ping-pong transfer loops, and jurisdiction boundary checks. Never overrides official documents.
3. **Community (`community`)**: Strictly separated (`verifiedOfficial: false`), never merged into official department records, and exported in its own `communitySubmissions` JSON array.
4. **Explicit UI & Health States**:
   - `current`: Verified within 90 days.
   - `stale`: `lastVerifiedDate` older than 90 days.
   - `conflicting`: Competing official circulars disagree on owning department or boundary.
   - `unavailable`: Referenced portal notice/PDF unreachable (`sourceStatus: 'unavailable'`); prior verified baseline preserved with explicit warning and last-verified date.
   - `missing` / `unverified`: Incomplete metadata or pending review.

## Privacy & PII Protection by Default (`governance.js`)

- `redactSensitiveText()` masks Aadhaar, PAN, phone numbers, email addresses, UPI IDs, IFSC codes, bank accounts, and personal citizen document numbers (`EPIC`/`PASSPORT`/`RATION`/`DL`) automatically on intake and review notes.
- `sanitizeCaseAlias()` rejects raw PII inside grievance reference aliases, enforcing masked identifiers only.
- Community notes or editorial flags containing scrubbed PII automatically enter `held_sensitive`.
- Zero server-side storage or external transmission; local user drafts under `civicbridge_grievance_transfer_graph_v1` can be wiped anytime from the Privacy tab.

## Maintenance Procedures

### 1. Adding or Updating an Official Department Charter or Transfer Protocol
1. Add or locate the `jurisdiction` and `department` records in `dataset.js` using `buildJurisdictionKey()` and valid `https://` portal URLs.
2. Never overwrite an existing `documents` snapshot in place when a circular changes; use `applyVersionedUpdate(existingDoc, incomingDoc)` in `ingestion.js` so:
   - `version` increments cleanly,
   - prior snapshots are marked `superseded: true` with `effectiveTo` populated,
   - `previousChecksum` is retained alongside the new SHA-256 checksum.
3. If an official circular URL becomes unreachable (`HTTP 404/503`), update `sourceStatus: 'unavailable'` and `unavailableReason` with the check date rather than deleting the baseline record.

### 2. Triaging Stale Records & Conflicts via Editorial Review
1. Run `assessSourceHealth(INITIAL_DATASET)` to identify `stale_verification`, `source_unavailable`, and `conflicting_record` items.
2. Review conflicting circulars against the nodal department portal and record status transitions via `transitionEditorialReview()` so every action is appended to `auditTrail[]`.
3. Refresh `lastVerifiedDate` only after verifying the live HTTPS government document.

### 3. Running Automated Verification
```bash
npx vitest run src/features/grievanceTransferContinuityGraph src/learn/LearnRoutes.test.jsx
npx eslint src/features/grievanceTransferContinuityGraph src/learn/routes/grievance-transfer-continuity-graph.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/grievanceTransferContinuityGraph src/learn/routes/grievance-transfer-continuity-graph.js
npm run build
```
