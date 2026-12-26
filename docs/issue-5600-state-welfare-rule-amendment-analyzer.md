# State Welfare Scheme Rule Amendment Impact & Existing Applicant Transition Analyzer (`#5600`)

- **Issue:** `#5600` (`[NSOC26][level3][feature] State Welfare Scheme Rule Amendment Impact and Existing Applicant Transition Analyzer`)
- **Route:** `/learn/state-welfare-rule-amendment-analyzer` (auto-discovered via [`src/learn/routes/state-welfare-rule-amendment-analyzer.js`](../src/learn/routes/state-welfare-rule-amendment-analyzer.js))
- **Feature Directory:** [`src/features/stateWelfareRuleAmendmentAnalyzer/`](../src/features/stateWelfareRuleAmendmentAnalyzer/)
- **Schema Version:** `1.0.0`

## Purpose & Out-of-Scope Boundaries

State welfare scheme rule amendments often change eligibility thresholds, required documents, or verification workflows while affecting **pending pre-cutoff applicants**, **existing renewing beneficiaries**, and **new post-effective applicants** differently. This module compares prior and amended rule versions side-by-side, traces effective-date and cutoff logic step-by-step, evaluates state/district/urban-rural jurisdiction boundaries, and links every claim to its primary official notice and last-verified date.

**Out of scope:**
- **No automatic government submissions** or portal form filing.
- **No legal determinations** or binding eligibility rulings.
- **No claim of official government endorsement.** Uncertain, conflicting, stale, unavailable, or cross-jurisdiction cases are explicitly flagged for confirmation by the competent state welfare authority.

> **Illustrative Reference Data Notice:** Portal links point to real HTTPS `.gov.in` / `.nic.in` welfare portals (`sjsa.maharashtra.gov.in`, `sevasindhugs.karnataka.gov.in`, `tn.gov.in`, `sspy-up.gov.in`, `pdsodisha.gov.in`). Sample circular numbers, rule versions, and dates in `dataset.js` are labelled illustrative reference data covering healthy, conflicting, stale, unavailable, and jurisdiction-boundary workflows.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/learn/routes/state-welfare-rule-amendment-analyzer.js` | Zero-conflict auto-discovered Learn route entry |
| `src/features/stateWelfareRuleAmendmentAnalyzer/schemas.js` | Normalized entities, jurisdiction key builder, provenance validators, out-of-scope guards |
| `src/features/stateWelfareRuleAmendmentAnalyzer/privacy.js` | PII/credential rejection & redaction, `.gov.in`/`.nic.in` URL enforcement, CSV formula escaping, role permissions |
| `src/features/stateWelfareRuleAmendmentAnalyzer/dataset.js` | Multi-state normalized seed dataset (`MH`, `KA`, `TN`, `UP`, `OD`) with immutable version history |
| `src/features/stateWelfareRuleAmendmentAnalyzer/ingestion.js` | Gazette & portal ingestion adapters, deterministic deduplication, immutable supersession, source-health checks, editorial review queue |
| `src/features/stateWelfareRuleAmendmentAnalyzer/analyzerEngine.js` | Rule version diff, jurisdiction boundary evaluator, reviewable effective-date transition engine, search/filters, low-bandwidth digest, exports |
| `src/features/stateWelfareRuleAmendmentAnalyzer/storage.js` | SSR-safe browser `localStorage` overlay (`civicbridge_welfare_amendment_analyzer_v1`) |
| `src/features/stateWelfareRuleAmendmentAnalyzer/StateWelfareRuleAmendmentAnalyzer.jsx` | Accessible 6-tab workspace with low-bandwidth toggle and mobile stacked tables |
| `src/features/stateWelfareRuleAmendmentAnalyzer/analyzer.css` | Theme-aware responsive & low-bandwidth styles |

## Documented Data Schemas (`v1.0.0`)

Every official entity carries `schemaVersion`, `entityType`, `dataLayer`, and `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`).

| Entity | Key Fields & Relationships |
| --- | --- |
| `authority` | `id`, `name`, `stateCode`, `stateName`, `jurisdictionLevel` (`union`/`state`/`district`/`ulb`), `parentAuthorityId`, `officialPortalUrl`, `enquiryDesk` |
| `jurisdiction` | `id`, `jurisdictionKey` (`state/district/scope`), `stateCode`, `urbanRuralScope`, `includedDistricts[]`, `excludedDistricts[]`, `domicileRequired`, `parentJurisdictionId`, `portabilityNotes` |
| `scheme` | `id`, `schemeCode`, `name`, `category`, `authorityId`, `jurisdictionId`, `benefitType`, `activeVersionId`, `statusCode` |
| `document` | `id`, `referenceNumber`, `title`, `documentKind`, `authorityId`, `jurisdictionId`, `publishedAt`, `effectiveDate`, `retrievedAt`, `lastVerifiedDate`, `sourceUrl`, `availability`, `checksum`, `documentVersion` |
| `rule_version` | `id`, `schemeId`, `seriesId`, `versionNumber`, `versionCode`, `documentId`, `effectiveDate`, `lastVerifiedDate`, `supersedesVersionId`, `supersededByVersionId`, `statusCode`, `incomeCeilingInr`, `benefitAmountInr`, `eligibilityCriteria[]`, `requiredDocuments[]`, `applicationDeadlineRule`, `changeHistory[]` |
| `amendment` | `id`, `schemeId`, `authorityId`, `jurisdictionId`, `baseRuleVersionId`, `targetRuleVersionId`, `amendmentDocumentId`, `publishedAt`, `effectiveDate`, `pendingCutoffDate`, `transitionalWindowEndDate`, `transitionalProvisions[]`, `applicantFacingChanges[]`, `conflictDocumentIds[]`, `changeHistory[]` |
| `editorial_review` | `id`, `targetEntityType`, `targetId`, `issueCategory`, `status`, `summary`, `conflictingCitations[]`, `lastReviewedAt`, `auditTrail[]` |
| `community_submission` | `id`, `dataLayer: 'community'`, `verifiedOfficial: false`, `targetAmendmentId`, `summary`, `citedOfficialUrl`, `redactionFindings[]`, `status` |

## Data Layer Separation

1. **`official`:** Authoritative entities traced to HTTPS `.gov.in` / `.nic.in` portals with verification dates.
2. **`derived`:** Computed rule diffs, jurisdiction boundary evaluations, effective-date decision traces, and source-health flags. Never mutates official records.
3. **`community`:** Field observations queued separately with `verifiedOfficial: false` and excluded from JSON exports unless explicitly requested.

## Ingestion, Deduplication & Source-Health Monitoring

- **Adapters (`ingestion.js`):** `adaptGazetteNoticePayload` and `adaptPortalRulePayload` normalize external feed shapes before passing through `validateIngestionBatch`.
- **Deduplication:** `computeRecordDedupeKey` (entity + authority/scheme + reference/series + version + effective date) and `computeContentFingerprint` prevent duplicate ingestion while preserving distinct versions.
- **Immutable History:** When a new `rule_version` supersedes an existing active version (`supersedesVersionId`), the prior version stays intact, transitions to `superseded`, links `supersededByVersionId`, and appends an entry to `changeHistory[]`.
- **Source-Health States:**
  - `healthy`: Verified within 120 days with official HTTPS link and available source.
  - `warning_aging`: Verified 121–180 days ago.
  - `stale`: Exceeds 180 days since `lastVerifiedDate` (triggers review queue + uncertainty alert).
  - `conflicting`: Competing active rule versions or contradictory notices (`conflictDocumentIds`).
  - `unavailable`: Primary source document unreachable/withdrawn (`availability !== 'available'`); prior verified baseline stays visible.
  - `missing_provenance`: Missing official URL or verification dates.

## Privacy & Sensitive Information Protection

- Prohibited sensitive keys (`aadhaar`, `pan`, `bankAccount`, `ifsc`, `rationCardNumber`, `pensionId`, `otp`, `fileData`, etc.) are rejected at ingestion and community intake.
- Free-text inputs run through `sanitizePlainText` (strips HTML/control chars) and `redactSensitiveText` (masks emails, phones, 12-digit IDs, PAN, IFSC, ration/pension/beneficiary IDs, credentials, and honorific names).
- CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Maintenance Procedures & Update Cadence

1. **Adding or Updating an Amendment:** Add the official `document`, immutable `rule_version` (linking `supersedesVersionId`), and `amendment` via `dataset.js` or `ingestRuleRecords()` using HTTPS `.gov.in`/`.nic.in` sources.
2. **Resolving Conflicts & Stale Records:** Reviewers verify the primary department circular on the official portal, move the item through `ALLOWED_REVIEW_TRANSITIONS` (`open` -> `under_review` -> `needs_official_confirmation` / `verified_update`), and record the citation in `auditTrail`.
3. **Cadence:** Event-driven ingestion within 5 working days of gazette/portal orders; automated freshness sweep flags >120d warnings and >180d stale items; editorial queue triage target of 5 working days.
4. **Verification Before Merging:**

```bash
npx vitest run src/features/stateWelfareRuleAmendmentAnalyzer src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateWelfareRuleAmendmentAnalyzer src/learn/routes/state-welfare-rule-amendment-analyzer.js
npm run lint:security
npm run contracts:check
npm run build
```
