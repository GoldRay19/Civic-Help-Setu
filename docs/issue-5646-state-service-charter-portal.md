# Public State Government Service Charter Revision & Department Compliance Disclosure Portal (`#5646`)

## Overview
- **Issue**: `#5646` — `[NSOC26][level3][feature] Public State Government Service Charter Revision and Department Compliance Disclosure Portal`
- **Route**: `/learn/state-service-charter-portal` (auto-discovered via [`src/learn/routes/state-service-charter-portal.js`](../src/learn/routes/state-service-charter-portal.js); no edits required to `src/App.jsx`)
- **Feature Module**: [`src/features/stateServiceCharterPortal/`](../src/features/stateServiceCharterPortal/)
- **Schema Version**: `1.0.0`

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official accreditation, compliance certification, legal decision, or automatic government transaction.
- **Never infers, calculates, or ranks a compliance score or grade.** Department-published compliance disclosure figures are displayed verbatim with reporting periods and source URLs.
- Enforced structurally by `findForbiddenScoreKeys()` / `assertNoComplianceScore()` in `schemas.js` and tested in automated suites.

## Versioned Schemas (`schemas.js`, v1.0.0)
Six versioned entities share explicit provenance metadata (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`) and a mandatory `dataLayer` tag (`official`, `derived`, or `public_submission`):

| Entity | Purpose |
| --- | --- |
| `authority` | Issuing state department / statutory RTPS commission and official portal URL |
| `location` | State, division, or district coverage scope |
| `project` | Charter revision programme / periodic compliance disclosure cycle |
| `document` | Official orders, revision notices, charter editions, portal notices, and raw compliance disclosures |
| `service` | Versioned service standard (SLA timeline, required docs, fees, grievance/appellate route, legal force basis, linked official order) |
| `status` | Explicit lifecycle status and source-health state (`healthy`, `stale`, `conflicting`, `unavailable`, `missing_provenance`) |

## Layer Separation
1. **`official`**: Validated source records linked to HTTPS `.gov.in` / `.nic.in` government portals.
2. **`derived`**: Version diffs, traceability reports, freshness/health evaluations, and detected cross-source conflicts.
3. **`public_submission`**: Citizen correction/conflict reports queued for editorial review; never mutates official records directly.

## Ingestion, Deduplication & Source-Health Checks (`ingestion.js`)
- Schema validation checks all 6 entities, ISO dates/timestamps, official HTTPS `.gov.in`/`.nic.in` URLs, forbidden upload/credential keys, and forbidden compliance-score fields.
- Deterministic deduplication uses `computeRecordDedupeKey()` and `computeContentFingerprint()` while keeping historical versions intact.
- Source-health checks flag:
  - **Healthy**: Verified within the 120-day review window.
  - **Stale**: `reviewedAt` older than 180 days (warning after 120 days).
  - **Conflicting**: Two active official records in the same logical series disagree on timeline, required documents, or grievance route.
  - **Unavailable**: Source document withdrawn or unreachable at last retrieval; prior verified baseline remains accessible.
  - **Missing Provenance**: Missing required dates or official URL.

## Role-Based Editorial Boundaries & Privacy Safeguards (`privacy.js`)
- Least-privilege roles (unknown roles default to `public_viewer`):
  - `public_viewer`: Read public views, compare versions, export references, submit sanitized corrections to queue.
  - `contributor`: Same as `public_viewer` plus view queue items.
  - `reviewer`: Triage (`pending_triage` → `under_review` / `needs_evidence` / `rejected`), verify (`verified_for_draft`), inspect audit trail.
  - `editor`: All reviewer permissions plus `publish_overlay`, `ingest_batch`, and `supersede_version`.
  - `maintainer`: Full editorial permissions plus `archive_record`.
- **Production note**: Client-side role selection is strictly a preview of permission boundaries. Production enforcement must derive roles from server-verified identity claims (never client input).
- **Privacy**: Free-text submissions and review notes automatically redact credentials/OTPs/tokens, email addresses, phone numbers, 12-digit IDs, PANs, long numeric IDs, and honorific-prefixed personal names. File uploads and secret keys are rejected outright.
- **Export safety**: CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON exports exclude unverified public submissions by default.

## Update Frequency
- **Charter Editions**: Quarterly scheduled review, plus event-driven ingestion within 5 working days of a notified Government Order or revision notice.
- **Compliance Disclosures**: Monthly/quarterly check aligned with issuing department disclosure cadence; warning after 120 days, stale after 180 days.
- **Source Health Checks**: Weekly link, metadata, and provenance validation across registered portals.
- **Correction Queue Triage**: Target 7 working days for submissions citing verifiable official references.

## Source Limitations
- State portals publish charters in inconsistent formats (HTML tables, scanned PDFs, gazette notices); scanned orders may lag structured portal updates.
- Administrative Citizen Charter timelines are not legally enforceable guarantees unless backed by a notified State RTPS / PSG Act schedule.
- Temporarily unavailable source URLs remain visibly flagged while preserving the last verified snapshot.
- Raw compliance disclosures reflect department self-reporting and are never independently certified or scored.
- Browser preview mode stores workflow edits locally (`localStorage` with in-memory fallback); no data is uploaded remotely.

## Maintenance Ownership
- **Primary Team**: Civic-Help-Setu Standards & Public Disclosure Registry Maintainers
- **Editorial Review Role**: Designated State Charter Reviewer (verifies provenance against `.gov.in`/`.nic.in` orders)
- **Schema Owner**: Civic Data Schema Working Group
- **Correction Escalation**: Submit through the portal's Public Corrections tab or open a repository issue referencing the official Government Order number and URL.

## Verification
```bash
npx vitest run src/features/stateServiceCharterPortal/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateServiceCharterPortal/ src/learn/routes/state-service-charter-portal.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateServiceCharterPortal/ src/learn/routes/state-service-charter-portal.js
npm run build
```
