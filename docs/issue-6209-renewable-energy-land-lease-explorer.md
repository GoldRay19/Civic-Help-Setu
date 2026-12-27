# Renewable Energy Project Land Lease & Local Benefit Disclosure Explorer

Issue: `#6209`  
Route: `/learn/renewable-energy-land-lease-explorer` (auto-discovered via `src/learn/routes/renewable-energy-land-lease-explorer.js`)  
Feature directory: `src/features/renewableEnergyLandLeaseExplorer/`

## Overview & Scope

This explorer provides a public-information workspace for inspecting official renewable-energy project land notices, parcel tenure categories, disclosed-only lease schedules, published community benefit commitments, document version histories, and structured public consultation questions.

No edits were made to `src/App.jsx` or shared global files; the tool uses the repository's auto-discovered `src/learn/routes/*.js` convention to avoid merge conflicts.

## Data Provenance & Source Separation

- **Explicit provenance fields** on every project `sourceRecord` and linked `documents[]` item:
  - `jurisdiction` (for example `IN-RJ`, `IN-MH`, `IN-GJ`, `IN-KA`, `IN-TN`, or fallback `IN-NATIONAL`)
  - `sourceUrl` (validated through `safeHttpUrl` from `src/utils/safeContent.js`; non-HTTP(S) schemes rejected)
  - `publicationDate`, `effectiveDate`, and `lastVerifiedDate` (strict ISO `YYYY-MM-DD`, including leap-year validation)
  - `version` and `verificationStatus`
- **Source vs. editorial separation:** Structured `sourceRecord` facts are stored and rendered separately from plain-language `editorialExplanation` text (visually distinguished by dashed editorial panels).
- **Illustrative reference notice:** Portal links reference official HTTPS parent domains (`mnre.gov.in`, `parivesh.nic.in`, `energy.rajasthan.gov.in`, `www.mahaurja.com`, `geda.gujarat.gov.in`, `kredl.karnataka.gov.in`, `www.teda.in`). Notice IDs, parcel figures, lease schedules, and milestones in `dataset.js` are labeled `illustrative_reference` examples modeled on published disclosure structures and must never be cited as verified statutory orders without checking the primary notice.
- **No fabricated rules, contacts, or compliance claims:** `assertNoComplianceAssertion` blocks independent compliance labels (such as `isCompliant` or `"verified compliant"`) across records and milestones. Milestone statuses track published documents only (`published_planned`, `document_submitted`, `authority_acknowledged`, `source_missing`, `not_independently_verified`, `superseded`).

## Configuration & Thresholds

Configured in `src/features/renewableEnergyLandLeaseExplorer/models.js`:

| Constant | Default | Purpose |
| --- | --- | --- |
| `DEFAULT_REFERENCE_DATE` | `'2026-12-27'` | Baseline date for freshness evaluation (override via `referenceDate` prop) |
| `DEFAULT_AGING_DAYS` | `90` | Days after `lastVerifiedDate` before marking a record `aging` |
| `DEFAULT_STALE_DAYS` | `180` | Days after `lastVerifiedDate` before raising a `stale` warning flag |
| `REQUIRED_DOCUMENT_TYPES` | `land_notice`, `environmental_clearance`, `planning_permission`, `lease_disclosure` | Missing active document types trigger review queue flags |

`RenewableEnergyExplorer` also accepts optional props `initialProjects`, `loadProjects` (async loader for exercising loading/error/retry flows), `referenceDate`, and `initialTab`.

## Privacy Safeguards

Implemented in `src/features/renewableEnergyLandLeaseExplorer/privacy.js`:

- `assertNoPrivateLandownerData` blocks forbidden private landowner fields (`ownerName`, `landownerName`, `aadhaar`, `pan`, `mobile`, `email`, `bankAccount`, `ifsc`, `homeAddress`, `mutationHolderName`, etc.) and unredacted personal identifiers in catalog data.
- Public summaries distinguish only tenure categories (`government_owned`, `private`, `community`, `mixed`, `not_stated`) and public notice parcel references.
- Device-local notes (consultation notes and review triage notes) are automatically scrubbed via `redactSensitiveText` before display and `localStorage` persistence under `civicbridge_renewable_land_lease_explorer_v1`.
- CSV exports neutralize formula injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Printable briefings rely on React text rendering plus `@media print` CSS and `window.print()` — no `document.write`, `innerHTML`, or `dangerouslySetInnerHTML`.

## Source Updates & Manual Review Responsibilities

When adding or updating a project record in `src/features/renewableEnergyLandLeaseExplorer/dataset.js` (or via an external `loadProjects` source):

1. Keep superseded notices in `documents[]` with `status: 'superseded'` and `supersededBy` pointing to the new active document ID; add a corresponding entry in `revisions[]` documenting before/after values and any cross-document conflict (`hasConflict: true`).
2. Leave `leaseDisclosure.termYears` and `leaseDisclosure.annualPaymentInr` as `null` whenever lease terms or payments are not officially published (`not_disclosed` or `pending_publication`).
3. Leave `areaHectares` as `null` for non-standard regional units (such as `bigha` or `guntha`) unless the official notice states an explicit SI hectare or acre conversion factor.
4. Set `lastVerifiedDate` only after a human maintainer opens and checks the issuing authority's primary notice.
5. Update `verificationStatus` honestly (`pending_review`, `stale_needs_recheck`, `source_unavailable`, `superseded`, `illustrative_reference`, or `verified_against_source`).

## Maintainer Verification Checklist

```bash
npx vitest run src/features/renewableEnergyLandLeaseExplorer src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/renewableEnergyLandLeaseExplorer src/learn/routes/renewable-energy-land-lease-explorer.js
npm run build
```

Verify manually before approving updates:
- Zero private landowner names, phones, emails, Aadhaar/PAN, or bank details appear in project cards, CSV exports, or printable briefings.
- Every disclosed lease rate matches the cited notice's unit basis and escalation note.
- No milestone or summary claims independent compliance.
- Mobile layout (≤ 640px) stacks comparison/document tables cleanly with 44px touch targets and working keyboard tab navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`).

## Module Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/renewable-energy-land-lease-explorer.js` | Auto-discovered Learn route entry |
| `src/features/renewableEnergyLandLeaseExplorer/models.js` | Domain enums, jurisdiction profiles, date/unit/source/lease validators, freshness checks, non-compliance guard |
| `src/features/renewableEnergyLandLeaseExplorer/privacy.js` | Private landowner guard, PII redaction, public summary sanitizer, CSV formula neutralization |
| `src/features/renewableEnergyLandLeaseExplorer/storage.js` | SSR-safe `localStorage` persistence with automatic note redaction |
| `src/features/renewableEnergyLandLeaseExplorer/dataset.js` | Multi-parcel, multi-phase, multi-revision illustrative reference dataset, glossary, and universal consultation questions |
| `src/features/renewableEnergyLandLeaseExplorer/explorerEngine.js` | Filtering, ownership/phase rollups, flag detection, revision diffs, unit-consistent comparison, checklist injection, printable briefing & CSV builders |
| `src/features/renewableEnergyLandLeaseExplorer/RenewableEnergyExplorer.jsx` | Accessible tabbed UI covering loading, empty, error, stale-data, and unavailable-source states |
| `src/features/renewableEnergyLandLeaseExplorer/explorer.css` | Responsive mobile-first stylesheet with low-bandwidth, reduced-motion, and `@media print` rules |
