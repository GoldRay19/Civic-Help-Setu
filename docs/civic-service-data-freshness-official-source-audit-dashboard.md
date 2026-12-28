# Civic Service Data Freshness and Official Source Audit Dashboard (#7338)

Route: `/learn/civic-service-data-freshness-official-source-audit-dashboard`

## Overview

A responsive, accessible admin audit dashboard and citizen-facing freshness guide for tracking:
- Official source URLs (`.gov.in` / `.nic.in` HTTPS domain validation)
- Last-verified dates and freshness bands (`fresh` ≤90 days, `aging` 91–180 days, `stale` >180 days)
- Expired notifications/circulars (`validUntil` past reference date)
- Recorded broken-link and portal-unavailable check snapshots (`404`, `410`, `timeout`, `5xx`)
- Conflicting official details preserved side by side until human review
- Missing or unverified values withheld explicitly (never invented)
- Human review queues with validated workflow transitions and mandatory rationale
- Privacy-scrubbed local evidence snapshots and correction drafts
- Plain-language citizen-facing warnings, checklists, and follow-up steps

## Conflict-Free Integration

This feature uses the repository's auto-discovered learning route registry (`src/learn/routes/*.js`), loaded dynamically by `src/learn/LearnRoutes.jsx`. No shared application files (`src/App.jsx`, `src/pages/Admin.jsx`, etc.) were modified.

### Files Added
- `src/learn/routes/civic-service-data-freshness-official-source-audit-dashboard.js`
- `src/features/civicServiceDataFreshnessAudit/schema.js`
- `src/features/civicServiceDataFreshnessAudit/privacy.js`
- `src/features/civicServiceDataFreshnessAudit/catalog.js`
- `src/features/civicServiceDataFreshnessAudit/engine.js`
- `src/features/civicServiceDataFreshnessAudit/storage.js`
- `src/features/civicServiceDataFreshnessAudit/translations.js`
- `src/features/civicServiceDataFreshnessAudit/DashboardPanels.jsx`
- `src/features/civicServiceDataFreshnessAudit/CivicServiceDataFreshnessDashboard.jsx`
- `src/features/civicServiceDataFreshnessAudit/workspace.css`
- `src/features/civicServiceDataFreshnessAudit/index.js`
- `src/features/civicServiceDataFreshnessAudit/engine.test.js`
- `src/features/civicServiceDataFreshnessAudit/privacyAndSchema.test.js`
- `src/features/civicServiceDataFreshnessAudit/CivicServiceDataFreshnessDashboard.test.jsx`
- `src/features/civicServiceDataFreshnessAudit/CivicServiceDataFreshnessDashboard.ssr.test.jsx`
- `docs/civic-service-data-freshness-official-source-audit-dashboard.md`

## Assumptions & Honest Limitations

1. **No live link checking or backend integration:** This workspace runs fully client-side. It does not crawl government sites, call live government APIs, or persist decisions to a shared database. Every HTTP check outcome (`ok_200`, `not_found_404`, `timeout`) is explicitly labeled as an illustrative recorded snapshot.
2. **Illustrative seed catalog:** Real Indian official portal domains are linked for authenticity, while conflict pairs, expiry dates, and recorded HTTP check snapshots are static illustrative entries used to demonstrate all audit states.
3. **Human-in-the-loop review:** Deterministic priority scores and status badges are triage aids only. The tool never auto-publishes or silently overwrites civic guidance.
4. **No invented values:** When a source is broken, unavailable, or missing, the rule's `value` stays `null` and the UI explicitly prints "Not verified / missing from official source".
5. **Independent platform safeguard:** Civic Help Setu is an independent informational platform. It implies no government affiliation and guarantees no official outcomes.

## Privacy & Security Safeguards

- Reviewer aliases, rationales, snapshot excerpts, and correction drafts run through `sanitizePlainText` and `scrubSensitiveText` before saving or exporting.
- Common sensitive patterns (Aadhaar, PAN, Indian mobile numbers, emails, IFSC codes, bank account numbers, API/bearer tokens) are detected and redacted.
- External links pass through `safeHttpUrl` and official HTTPS domain validation (blocking `http:`, `javascript:`, `data:`, embedded credentials, and non-official domains).
- No `dangerouslySetInnerHTML` or raw HTML injection is used.
- Local persistence uses `localStorage` (`chs_civic_service_data_freshness_audit_v1`) with graceful in-memory fallback and a one-click **Clear local audit data** button.

## Update Process for Maintainers

1. Open the official portal or Government Order directly and confirm HTTPS and official domain status.
2. Verify publication date, effective date, and optional `validUntil` date for temporary drives.
3. Update `OFFICIAL_SOURCES` and `AUDIT_RULE_ITEMS` in `src/features/civicServiceDataFreshnessAudit/catalog.js` with exact `lastVerifiedDate`, `lastCheckedDate`, and `lastCheckOutcome`.
4. If two official sources conflict, keep both records and share the same `conflictGroupKey` until the active order is confirmed.
5. Update `CATALOG_METADATA.lastCatalogReviewDate` and increment `RULE_VERSION` in `schema.js` if freshness thresholds or classification rules change.
6. Run unit, privacy, UI, SSR, lint, and security-lint checks before opening a PR.

## Verification Commands

```bash
npx vitest run src/features/civicServiceDataFreshnessAudit src/learn/LearnRoutes.test.jsx
npx eslint src/features/civicServiceDataFreshnessAudit src/learn/routes/civic-service-data-freshness-official-source-audit-dashboard.js
npm run lint:security
npm run build
```
