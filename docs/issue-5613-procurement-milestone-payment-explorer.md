# Issue #5613: Public Government Procurement Delivery Milestone and Payment Certificate Linkage Explorer

## Purpose and strict boundaries

Route: `/learn/procurement-milestone-payment-explorer` (registered in `src/learn/routes/procurement-milestone-payment-explorer.js`).

This explorer links published tender/contract awards with delivery milestones, inspection records (such as Provisional Receipt Certificates, measurement books, and Consignee Receipt and Acceptance Certificates), payment certificates/sanctions, and completion/handover notices.

**Out-of-scope guarantees:**
- **No automatic approval, certification, payment processing, or legal determination** is performed by Civic Help Setu.
- **Missing data is never interpreted as non-performance, delay, or non-payment.** Unrecorded stages are explicitly labelled unknown / not publicly recorded in the inspected bundle.
- **Inferred joins are always explicitly labelled** as `Inferred join · unverified` with the matching rule exposed.
- No live government award, inspection, or payment records are bundled as official ground truth; local JSON imports remain in page memory only and are labelled `user_transcribed` (unverified) or `synthetic_demonstration`.

## Normalized data models (schema version 1)

Defined and validated in `src/features/procurementMilestonePaymentExplorer/model.js` and `catalog.js`:

1. **`authority`**: `id`, `name`, `authorityType`, `level` (`national` | `state` | `district` | `local`), `state`, `officialPortalUrl` (HTTPS), `lastVerifiedDate`, `availability`.
2. **`location`**: `id`, `country`, `state`, `district`, `blockOrUlb`, `siteLabel`, `jurisdictionScope` (coarse project/consignee scope only; exact residential coordinates and personal addresses are blocked).
3. **`effectivePeriod`**: `id`, `label`, `validFrom`, `validTo`, `milestoneDueDate`, `inspectionWindowDays`, `paymentReleaseWindowDays`, `timezone` (`Asia/Kolkata`), `periodBasis`. Rejects reversed dates (`validTo < validFrom`) and malformed calendar dates.
4. **`status`**: `id`, `code` (`recorded` | `partial` | `pending_disclosure` | `superseded` | `withdrawn` | `unavailable` | `conflicting` | `unknown`), `stage`, `label`, `isTerminal`, `basis`, `derivedFromDocumentIds`, `sourceHealth`, `isOfficialFinding` (must remain `false` for non-official records).
5. **`document`**: `id`, `seriesId`, `version`, `previousVersion`, `contractReference`, `contractTitle`, `stage` (`award` | `milestone` | `inspection` | `payment` | `completion` | `amendment`), `title`, `referenceNumber`, normalized foreign keys (`authorityId`, `locationId`, `effectivePeriodId`, `statusId`), `eventDate`, `amountInr` (`null` when undisclosed), `linkedDocumentId`, `linkedReferenceNumber`, `parentDocumentId`, `recordOrigin`, and `source` (`title`, `authority`, `url`, `publishedDate`, `retrievedAt`, `lastVerifiedDate`, `checksum`).

## Separation of data layers

1. **Official source catalogue (`official_catalogue`)**:
   - Curated pointers to verified official Indian procurement/financial portals (`eprocure.gov.in`, `gem.gov.in`, `doe.gov.in`, `pfms.nic.in`, `rtionline.gov.in`) checked on `2026-12-28`.
   - Reviewed via `GET/POST /api/procurement-milestone-sources` using `procurementMilestoneSourceReviews`.
2. **Derived indicators (`derived_indicator`)**:
   - Computed deterministically from linked records (`stageCoverage`, explicit vs `inferred_reference` join edges, 90-day staleness flags, missing-version warnings, and cross-stage date checks such as payment certificates dated before contract award).
   - Displayed with explicit non-authoritative disclaimers and never stored as official findings.
3. **Public discrepancy submissions (`public_submission`)**:
   - Submitted through a strict, PII-free schema via `POST /api/procurement-milestone-submissions` (`procurementMilestoneSubmissions` collection).
   - Accepts only state, district, public contract reference, stage, enumerated discrepancy category, HTTPS `.gov.in`/`.nic.in` source URL (or `"unavailable"`), `observedOn`, and explicit consent.
   - Pending, rejected, withheld, and escalated records never appear on public `GET` (which returns `approved` entries only with `isOfficialFinding: false`).

## Ingestion, deduplication, and source-health checks

- `ingestLifecycleBundle()` validates all normalized tables, foreign keys, HTTPS URLs, ISO timestamps, calendar dates, PII guards, and out-of-scope field bans (`autoApproved`, `certifiedPaymentRelease`, `paymentProcessed`, `legalDetermination`, `penaltyAssessed`, `contractorBlacklisted`).
- Identical `(seriesId, version)` copies collapse deterministically (`deduplicatedCount`); conflicting copies of the same `(seriesId, version)` or conflicting `(referenceNumber, version)` across series are quarantined into `issues` for editorial review instead of overwriting history.
- `assessSourceHealth()` marks sources older than 90 days since `lastVerifiedDate` / `checked` as `stale`, missing/future dates as `unverified`, and editorially flagged/withheld records accordingly.
- Maintainers can run `node scripts/check-procurement-milestone-catalog.mjs` (or with `--network` for timed `HEAD` probes against allowlisted authority hosts) to audit catalog health.

## Retention, correction, and update workflows

### Retention policy
- **Browser-local imports & SHA-256 checks**: Held solely in React component memory during the active page session; discarded immediately on reload or navigation. Files selected for local SHA-256 digest calculation are hashed via Web Crypto in-browser and are never uploaded.
- **Public exports (JSON / CSV)**: Include `schemaVersion`, `exportedOn`, `exportedAt`, complete `sourceReferences[]` (URLs, versions, retrieval timestamps, last-verified dates, checksums), and explicit non-authority/missing-data disclaimers. CSV cells neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`). Unapproved public submissions are never included in lifecycle exports.
- **Server collections (`procurementMilestoneSourceReviews`, `procurementMilestoneSubmissions`)**: Retained under deployment Firestore retention and backup rules with immutable `events` / `auditHistory` logs. Audit entries store pseudonymous SHA-256 reviewer identifiers and never raw emails or personal identifiers.

### Correction workflow
- **Official source catalogue corrections**: Public users submit a bounded flag (`broken`, `changed`, `conflict`, `appeal`) to `/api/procurement-milestone-sources`. An authenticated Clerk `admin` scoped to the matching jurisdiction either `withhold`s the entry or verifies the updated source (`publish`), incrementing `revision` and appending an immutable audit event. Any change to the catalog record digest automatically invalidates prior verification in `municipalChecklistStore`.
- **Conflicting or sensitive public submissions**: Authenticated jurisdiction-scoped admins inspect `GET /api/procurement-milestone-submissions?view=queue` and transition items via `PATCH` to `approved`, `escalated_conflict_review`, `withheld_sensitive`, or `rejected` with an enumerated `reasonCode`. Escalated conflicts can later reach a terminal decision; terminal decisions reject further conflicting edits with `409`.
- **Document version corrections**: Updated contracts or milestones must append a new integer `version` referencing `previousVersion` rather than mutating prior versions in place.

### Update workflow & rollback
- Maintainers verify official portal URLs and metadata at least every **90 days** and after any reported flag, updating `checked` / `retrievedAt` and appending new catalog `version` entries via reviewed commits.
- Rollback: Revert the route/handler registrations in `api/[...path].js` and `src/learn/routes/procurement-milestone-payment-explorer.js` while retaining Firestore audit collections intact. No schema migration of existing collections is required.

## Verification

Run automated unit, UI, API, route, and build checks:
```bash
npx vitest run src/features/procurementMilestonePaymentExplorer api/_lib/handlers/procurement-milestone-sources.test.js api/_lib/handlers/procurement-milestone-submissions.test.js src/learn/LearnRoutes.test.jsx
node scripts/check-procurement-milestone-catalog.mjs
npx eslint src/features/procurementMilestonePaymentExplorer/ src/learn/routes/procurement-milestone-payment-explorer.js api/_lib/handlers/procurement-milestone-sources.js api/_lib/handlers/procurement-milestone-submissions.js scripts/check-procurement-milestone-catalog.mjs
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/procurementMilestonePaymentExplorer/ src/learn/routes/procurement-milestone-payment-explorer.js
npm run build
```

## Manual QA checklist
1. Open `/learn/procurement-milestone-payment-explorer` and verify no live contract awards or payment records are fabricated on initial load.
2. Load the illustrative synthetic demonstration bundle; verify `DEMO-MUNI-PUMP-2025-01` highlights its inferred payment join (`Inferred join · unverified`), stale inspection date (`> 90 days`), and missing completion notice without implying non-performance.
3. Toggle **Low-bandwidth mode** and confirm secondary explanations collapse while table headers, provenance URLs, last-verified dates, and disclaimers remain accessible at phone and desktop widths.
4. Test filters (authority, state, district, stage, linkage type, source health, reversed date range alert) and `Reset filters`.
5. Import a bundle with duplicate identical records (collapsed), conflicting duplicate versions (held in review box), and a missing `v1` before `v2` (`missing-version` issue); confirm no silent overwrite.
6. Export public JSON and CSV and inspect them for source references, timestamps, checksums, formula neutralization, and disclaimers.
7. Verify non-admins cannot view or mutate the editorial moderation queue, while an in-scope admin can moderate pending/escalated submissions and source reviews.
