# Public District Public Works Land Acquisition Compensation Record Navigation Workspace (#5619)

## Overview

- **Route**: `/learn/district-public-works-land-acquisition-compensation-workspace`
- **Auto-discovery entry**: `src/learn/routes/district-public-works-land-acquisition-compensation-workspace.js`
- **Feature directory**: `src/features/districtPublicWorksLandAcquisition/`

This workspace helps affected residents and support workers navigate public land acquisition notices, statutory rules, responsible authorities, published forms, award index records, and objection or reference channels across departments without calculating legal compensation or collecting sensitive landholder details.

### Out of Scope

Civic Help Setu **does not**:
- calculate any compensation amount, solatium, multiplier, or interest as legally due;
- decide legal rights or certify statutory compliance;
- generate or submit official objections, claims, or §64 reference applications automatically;
- store personal landholder details, ownership deeds, bank accounts, or full khasra/khatauni identifiers.

---

## Reuse Without Duplication

| Existing Shared Asset | How It Is Reused |
| --- | --- |
| `src/services/issue2356ScholarshipAlertService.js` (`parseDay`, `istDay`) | Deterministic IST calendar date validation and reference date selection. |
| `src/services/issue3384LandAcquisitionAwardExplainerService.js` (`checkSourceFreshness`, `MAX_VERIFICATION_AGE_DAYS`) | Shared 90-day freshness/staleness check policy. |
| `src/services/accessControl.js` (`getCurrentActor`, `roleOf`, `subscribeActor`) | Role-aware gating for human editorial review decisions. |
| `src/constants/stormwaterAccountability.js` (`PROHIBITED_PII_PATTERNS`) | Baseline PII regex patterns extended for landholder/khasra identifiers. |
| `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`) | Plain-text sanitization and credential-free HTTPS URL validation. |
| `src/services/sourceVerificationService.js` (`inspectOfficialSource`) | Official government domain verification helper. |
| `src/services/asyncRetryPolicyService.js` (`sanitizeErrorMessage`) | Safe user-facing error sanitization. |
| `src/components/common/StandardPageHeader.jsx` | Unified accessible breadcrumb + single `<h1>` page header. |
| `src/components/common/AsyncStatePanel.jsx` | Accessible `LoadingState`, `EmptyState`, and `ErrorState` views. |

Cross-links connect readers to `/learn/land-acquisition-planner`, `/learn/public-works-quality-portal`, and `/learn/public-works-completion-dlp-explorer`.

---

## Reusable Data Model (`schemas.js`)

All catalog and runtime records use normalized, reusable entity schemas:

| Entity (`entityType`) | Key Fields | Purpose |
| --- | --- | --- |
| `jurisdiction` | `key`, `level` (`national`/`state`/`district`/`project`), `stateCode`, `district`, `projectCode`, `parentKey`, `officialHostAllowlist` | Strict hierarchical jurisdiction scoping (`IN` → `IN/MH` → `IN/MH/NASHIK` → `IN/MH/NASHIK/RING-RD`) and allowed official domains. |
| `authority` | `id`, `name`, `shortName`, `role`, `level`, `jurisdictionKey`, `officialPortalUrl`, `officeDesk`, `lastReviewedAt` | Responsible government offices (India Code, DoLR, NALSA/DLSA, Collectorates/SLAOs). |
| `programme` | `id`, `name`, `code`, `sector`, `authorityId`, `jurisdictionKey`, `facilityIds`, `statutoryBasisId`, `status`, `sourceUrl`, `retrievedAt`, `lastReviewedAt` | Acquisition programme or district index linking statutory rules and corridors. |
| `facility` | `id`, `name`, `facilityType`, `programmeId`, `authorityId`, `jurisdictionKey`, `corridorOrZone`, `status`, `sourceUrl`, `retrievedAt`, `lastReviewedAt` | Non-address corridor or public office desk reference. |
| `status` | `id`, `label`, `tone`, `description`, `requiresAction` | Explicit states: `verified`, `stale`, `conflicting`, `unavailable`, `superseded`, `withdrawn`, `pending_review`, `rejected`. |
| `document` | `id`, `documentKey`, `kind`, `version`, `versionLabel`, `supersedesId`, `supersededById`, `authorityId`, `programmeId`, `facilityId`, `jurisdictionKey`, `stageIds`, `sourceUrl`, `referenceCode`, `publishedDate`, `effectivePeriod` (`start`/`end`/`ongoing`/`note`), `retrievedAt`, `lastReviewedAt`, `availability`, `conflictWithId`, `status`, `forms`, `officialRuleNote`, `checksum` | Versioned, source-linked authority record with deterministic FNV-1a checksum. |

### Strict Data Layer Separation

Every record carries a `dataLayer`:
- `authority_published`: Official rules, statutes, portal listings, and form references.
- `user_observation`: Private, user-maintained chronology notes (`Unverified user-maintained note`). Never modifies or overrides official records.
- `editorial_review`: Review flags (conflicts, sensitive content, legal ambiguity) and append-only audit trail events.

---

## Source Ingestion, Deduplication & Staleness Rules (`engine.js`)

`ingestSourceRecords(existingDocuments, incomingRecords, options)` runs pure, deterministic checks:

1. **Validation**: Validates entity shape, lowercase slug ID, positive integer version, valid UTC ISO-8601 `retrievedAt` timestamp, valid `YYYY-MM-DD` date windows (`effectivePeriod.end >= effectivePeriod.start`), known `authorityId`/`jurisdictionKey`, credential-free HTTPS `.gov.in`/`.nic.in` URL matching the jurisdiction's `officialHostAllowlist`, and absence of sensitive landholder data.
2. **Deduplication**: Skips identical records matching checksum or canonical content signature (stripping URL `#fragment` and ignoring runtime-derived `stale` status so re-ingesting stale snapshots deduplicates cleanly).
3. **Source updates**: A record sharing `documentKey` with a strictly higher `version` supersedes the prior version (`status: 'superseded'`, `supersededById` / `supersedesId` linked). Lower-version downgrades are rejected (`downgrade_rejected`).
4. **Conflict detection**: Same `id` or `documentKey` + same `version` with divergent dates, source URL, authority, or wording marks both records `conflicting` and queues an `editorial_review` conflict flag.
5. **Stale-record detection**: Reuses the 90-day `MAX_VERIFICATION_AGE_DAYS` threshold. Explicit states (`unavailable`, `conflicting`, `withdrawn`, `superseded`, `rejected`) always override age-based freshness. Future-dated review/published timestamps resolve to `pending_review` with flag `future_timestamp`.

---

## Privacy-by-Design Controls (`privacy.js` & `storage.js`)

- Detects and redacts Aadhaar, PAN, phone numbers, email addresses, passwords/OTPs/PINs, bank IFSC, UPI IDs, card/account numbers, exact house/flat/door addresses, vehicle plates, GPS coordinates, labeled landholder/owner/heir names, and khasra/khatauni/deed identifiers before local persistence or export.
- Parcel references allow only short non-identifying aliases (`P-01`, `LOT-A`).
- Local persistence (`chs.district_pw_land_acq_nav.v1`) supports **Session-only mode**, corrupt-payload recovery, memory fallback for SSR/restricted browsers, and a two-step **Delete Local Data** purge.
- CSV exports neutralize formula injection (`=`, `+`, `-`, `@`, tab, CR).
- Evidence bundle downloads require passing a residual-PII audit and explicit user inspection consent.

---

## Editorial Update Process

1. **Flagging**: Automated ingestion conflicts or user-submitted flags (`conflict`, `sensitive_content`, `legal_ambiguity`, `stale_source`, `broken_link`, `metadata_correction`) enter the Human Editorial Review Queue with sensitive text redacted.
2. **Role-gated review**: Only sessions passing `roleOf(actor) === 'admin'` via `src/services/accessControl.js` may record decisions (`approve_record`, `mark_conflicting`, `mark_unavailable`, `mark_stale`, `redact_sensitive_content`, `request_clarification`, `reject_flag`). Guests and citizen accounts have read-only review status and cannot mutate decisions.
3. **Append-only audit trail**: Every decision records `beforeStatus`, `afterStatus`, `decision`, `reviewerRole`, `note`, `reviewedAt`, `prevDigest`, and `eventDigest`.
4. **Updating `catalog.js`**: Local approvals do not silently overwrite the bundled catalog. Maintainers update `catalog.js` via a reviewed Git pull request incrementing `version`, linking `supersedesId`/`supersededById`, updating `retrievedAt`/`lastReviewedAt`, and verifying official `.gov.in`/`.nic.in` links. Shared production review persistence requires backend/Firebase security rules (see `docs/ACCESS_CONTROL.md`).

---

## Verification

### Automated Checks

```bash
npx vitest run src/features/districtPublicWorksLandAcquisition src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtPublicWorksLandAcquisition src/learn/routes/district-public-works-land-acquisition-compensation-workspace.js
npm run lint:security
npm run build
```

### Manual Checklist

- [ ] Confirm single `<h1>`, skip link, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), and visible `:focus-visible` outlines.
- [ ] Confirm mobile responsiveness (`<= 640px`) with table scroll wrappers and zero page-level horizontal overflow.
- [ ] Verify all external links use `https://` on `.gov.in`/`.nic.in` domains with `target="_blank" rel="noopener noreferrer"`.
- [ ] Confirm `Conflicting`, `Stale`, `Unavailable`, `Superseded`, and `Withdrawn` states render visibly.
- [ ] Confirm user observations show `User-Maintained Observation (Unverified)` and auto-redact sensitive identifiers.
- [ ] Confirm guest/citizen sessions cannot invoke editorial approval actions while admin sessions append audit events.
- [ ] Verify JSON/CSV/plain-text evidence bundles include zero calculated compensation amounts and pass the privacy audit.
