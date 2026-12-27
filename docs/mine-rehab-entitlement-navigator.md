# Public Mine Rehabilitation and Resettlement Entitlement Document Navigator

Issue: #6211
Route: `/learn/mine-rehab-entitlement-navigator`

## Overview

The **Mine Rehabilitation & Resettlement Entitlement Document Navigator** helps communities browse public rehabilitation plans, orders, and approved resettlement documents; trace plain-language summaries to exact source clauses and pages; compare commitments across plan versions and authority transitions; separate verified meeting facts from resident feedback; and prepare printable evidence and question checklists without collecting personal identity documents.

This module is registered via `src/learn/routes/mine-rehab-entitlement-navigator.js` so `src/learn/LearnRoutes.jsx` discovers it automatically without modifying `src/App.jsx` or other shared files.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/learn/routes/mine-rehab-entitlement-navigator.js` | Auto-discovered `/learn` route registration |
| `src/features/mineRehabEntitlementNavigator/privacy.js` | PII detection, deterministic redaction, reference masking, `.gov.in`/`.nic.in` HTTPS URL validation, and identity-document filename guard |
| `src/features/mineRehabEntitlementNavigator/schemas.js` | Strict ISO date parsing, source-document validation, editorial-explanation separation validation, meeting summary validation, and JSON document pack parser |
| `src/features/mineRehabEntitlementNavigator/catalog.js` | Separated `SOURCE_DOCUMENTS` (official-layer metadata) and `EDITORIAL_EXPLANATIONS` (plain-language summaries), plus projects/phases, version comparisons, grievance channels, meeting summaries, and checklist templates |
| `src/features/mineRehabEntitlementNavigator/translations.js` | English (`en`), Hindi (`hi`), and Marathi (`mr`) labels with explicit translation `reviewStatus` metadata |
| `src/features/mineRehabEntitlementNavigator/navigatorEngine.js` | Freshness date-boundary evaluation, multi-facet filtering, source-editorial pairing, jurisdiction-change detection, version comparison, editorial follow-up queue, retrieval failure/empty recovery, and redacted print packet builder |
| `src/features/mineRehabEntitlementNavigator/storage.js` | Offline-first browser `localStorage` persistence (sanitized before saving) with safe in-memory fallback |
| `src/features/mineRehabEntitlementNavigator/navigator.css` | Responsive, high-contrast, keyboard focus-visible, and `@media print` stylesheet |
| `src/features/mineRehabEntitlementNavigator/MineRehabEntitlementNavigator.jsx` | Accessible tabbed UI covering Documents & Clauses, Entitlements, Revisions & Compare, Grievance Channels, Community Meetings, and Checklist & Print |

## Data Provenance & Source Separation

- **Official portals only:** All active `sourceUrl` values are validated to require HTTPS with no embedded credentials and an exact or subdomain match for `.gov.in` / `.nic.in` (e.g., `https://dolr.gov.in/`, `https://coal.gov.in/`, `https://mines.gov.in/`, `https://www.india.gov.in/`).
- **No fabricated live government claims:** Project-specific plan IDs, clauses, excerpts, and comparison tables are explicitly labeled `provenanceType: 'illustrative_demo'`. Grievance contacts are never invented; unpublished channels are marked `needs_verification` or `not_published`.
- **Separated layers:**
  - `SOURCE_DOCUMENTS` stores official metadata only (`jurisdiction`, `sourceUrl`, `effectiveDate`, `publicationDate`, `lastVerifiedDate`, `clauseRef`, `pageNumber`, `status`, `availability`).
  - `EDITORIAL_EXPLANATIONS` declares `recordLayer: 'editorial'`, links back via `sourceId` + `clauseRef` + `pageNumber`, and tracks `reviewStatus` (`reviewed`, `draft`, `pending_review`, `needs_translation_review`) plus `lastReviewedDate` and `reviewerRole`.
- **Meeting summaries:** Every meeting record enforces separate `verifiedFacts` and `residentFeedback` arrays so unverified community concerns are never conflated with official minutes.

## Configuration & Stale-Data Boundaries

Freshness thresholds are configured in `CATALOG_METADATA` (`catalog.js`):

- `referenceDate`: ISO `YYYY-MM-DD` date used to evaluate freshness (default `2026-12-27`, overridable via component prop for testing).
- `staleThresholdDays`: `180` days.
  - `ageDays <= 180`: remains `current` (boundary inclusive).
  - `ageDays > 180`: flagged `stale` and automatically queued for editorial follow-up.
  - `effectiveDate > referenceDate`: flagged `upcoming`.
  - `lastVerifiedDate > referenceDate` or invalid rollover date: flagged `invalid_date`.
  - Missing files or non-HTTPS/non-official URLs: flagged `unavailable` and queued at high priority.

## Privacy Safeguards

- The navigator never collects, uploads, or transmits Aadhaar, PAN, Voter ID, passport, ration card numbers, bank account numbers, IFSC codes, UPI handles, emails, phone numbers, credentials, or personal case files.
- `redactSensitiveText()` and `maskReferenceCode()` sanitize checklist inputs, meeting drafts, local storage writes, and printable summaries.
- `checkDisallowedAttachmentName()` warns against keeping files whose names indicate identity documents or personal case files.
- All user-entered checklist items and notes stay strictly local in browser `localStorage` (with safe memory fallback) and can be wiped immediately via **Clear local data**.

## Manual Review Responsibilities & Source Update Workflow

When maintainers update the catalog with verified public records:

1. **Confirm primary source:** Open the official `.gov.in` / `.nic.in` gazette or authority portal and verify the document number, version, issuing authority, jurisdiction, `publicationDate`, `effectiveDate`, exact `clauseRef`, and `pageNumber`.
2. **Validate schema:** Run `parseDocumentPack()` / `validateSourceDocument()` and `validateEditorialExplanation()` before committing changes.
3. **Preserve history:** Do not delete superseded plans; mark the older record `status: 'superseded'` with `supersededBy: '<new-id>'`, and record corrigenda with `status: 'corrected'` and `correctsDocId: '<target-id>'`.
4. **Track authority transitions:** If oversight shifts across phases, update `jurisdictionChangedFrom` and `jurisdictionChangeNote` on the project phase so the Jurisdiction Change Alert Banner fires automatically.
5. **Surface conflicts & gaps:** If two orders disagree, mark `status: 'conflicting'` with a clear `conflictNote`. If a PDF is missing or a link breaks, keep `availability: 'missing'` or `'broken_link'` so the Editorial Follow-Up Queue displays it transparently.
6. **Review translations:** Update localized `reviewStatus` from `draft` / `pending_review` / `needs_translation_review` to `reviewed` only after bilingual legal-literacy sign-off.
7. **Update verification date:** Bump `lastVerifiedDate` only after manually checking the official source URL.

## Accessibility & Recovery States

- Semantic single `<h1>`, ordered `<h2>`/`<h3>`, labeled form controls, and visible `:focus-visible` outlines.
- Roving arrow-key, `Home`, and `End` keyboard navigation across `role="tablist"` / `role="tab"` / `role="tabpanel"`.
- Live-region announcements (`aria-live="polite"`) for filter resets, flagging, and local saves; `role="alert"` for retrieval errors and PII warnings.
- Dedicated states for `loading`, `empty` (with Reset filters), `error` (with Retry and official-portal recovery guidance), `stale-data`, and `unavailable-source`.
- `@media print` rules produce clean, PII-masked evidence and question checklists without navigation chrome.

## Automated Testing

Run unit, integration, SSR, and route-registry tests:

```bash
npx vitest run src/features/mineRehabEntitlementNavigator src/learn/LearnRoutes.test.jsx
```

Run ESLint (normal + security config) on the new feature files:

```bash
npx eslint src/features/mineRehabEntitlementNavigator src/learn/routes/mine-rehab-entitlement-navigator.js
npm run lint:security
```
