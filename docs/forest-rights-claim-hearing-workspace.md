# Forest Rights Claim Community Hearing & Decision Record Preparation Workspace (`#6205`)

A state-aware, source-linked, privacy-preserving educational preparation workspace for Forest Rights Act (FRA, 2006) claim preparation, community hearing templates, acknowledgement requests, deficiency/notice guidance, and decision record tracking.

## Route & Zero-Conflict Design

- **Route**: `/learn/forest-rights-hearing-workspace` (auto-discovered via [`src/learn/routes/forest-rights-hearing-workspace.js`](../src/learn/routes/forest-rights-hearing-workspace.js) with zero edits to `src/App.jsx` or shared registries).
- **Relationship to `#3782` (`/forest-rights-workspace`)**: The existing `#3782` workspace remains untouched and is linked as a complementary resource from the workspace header. This module focuses on separated source provenance, state-level staleness/supersession tracking, overlapping claim scenarios, hearing/decision communication distinctions, acknowledgement drafts, deficiency guidance, and contributor translation-review metadata.

## File Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/forest-rights-hearing-workspace.js` | Auto-discovered Learn route entry |
| `src/features/forestRightsHearingWorkspace/catalog.js` | Strictly separated `AUTHORITATIVE_SOURCES` and `EDITORIAL_EXPLANATIONS`, jurisdictions, pathways, checklists, committee roles, notice guidance, and synthetic overlap scenarios |
| `src/features/forestRightsHearingWorkspace/privacy.js` | PII & sensitive-location detection/redaction, reference masking, CSV formula neutralization, and HTTPS `.gov.in`/`.nic.in` URL validation |
| `src/features/forestRightsHearingWorkspace/storage.js` | SSR-safe `localStorage` persistence with in-memory fallback (dates, masked refs, checklist progress, and redacted notes only) |
| `src/features/forestRightsHearingWorkspace/translations.js` | UI copy (`en`, `hi`, `mr`, `or`) and source-linked terminology glossary with translation-review status metadata |
| `src/features/forestRightsHearingWorkspace/hearingEngine.js` | Pure domain logic for date parsing, source schema validation, freshness/supersession evaluation, overlap analysis, stage validation, acknowledgement/offline export builders, and retrieval recovery states |
| `src/features/forestRightsHearingWorkspace/ForestRightsHearingWorkspace.jsx` | Accessible tabbed workspace UI with keyboard navigation, plain-language toggle, recovery states, and offline print/export actions |
| `src/features/forestRightsHearingWorkspace/hearingWorkspace.css` | Responsive mobile-first, theme-aware, focus-visible, and `@media print` styles |

## Data Provenance & Manual Review Responsibilities

1. **Separated Source Records vs. Editorial Notes**:
   - Every record in `AUTHORITATIVE_SOURCES` explicitly declares `id`, `title`, `authority`, `jurisdiction`, `sourceUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedDate`, `reviewCycleDays`, `status`, `supersedes`, `supersededBy`, and `correctedFrom`.
   - Unverified state gazette dates remain explicitly `null` rather than fabricated.
   - Editorial summaries live separately in `EDITORIAL_EXPLANATIONS` and link to `sourceIds[]`.
2. **Stale, Superseded, Corrected & Unavailable States**:
   - `evaluateSourceFreshness()` flags sources older than `reviewCycleDays` (default 180 days for state entries, 365 days for baseline statutes), missing `lastVerifiedDate`, or marked `stale`, `superseded`, or `unavailable`.
   - Sample state records demonstrate real editorial tracking: `src-state-od-legacy-note` (`stale`), `src-state-jh-superseded-circular` (`superseded` by `src-state-jh-portal`), `src-fra-rules-2007` (`corrected` / read together with `src-fra-rules-2012-amendment`), and `src-state-mp-unavailable` (`unavailable`).
3. **Maintainer Source Update Workflow**:
   - Verify any updated circular directly on the official `.gov.in` or `.nic.in` portal before editing `catalog.js`.
   - Update `publicationDate`, `effectiveDate`, and `lastVerifiedDate` (`YYYY-MM-DD`).
   - Do **not** delete superseded records; keep them with `status: 'superseded'` and set `supersededBy` to the new source record ID so audit traceability is preserved.
   - Run unit and integration tests after every catalog change.

## Privacy & Community-Safety Safeguards

- **No File Uploads**: The UI intentionally omits `<input type="file">`. Evidence scans, maps, and personal IDs stay strictly offline.
- **No Server Transmission**: Local drafts persist only in browser `localStorage` (`chs_fra_hearing_workspace_v1`) with an explicit clear button.
- **Automated Detection & Redaction**: `privacy.js` flags and redacts Aadhaar-like IDs, PAN, Voter ID, phone numbers, email addresses, IFSC, UPI handles, GPS coordinates, forest compartment/beat/survey/khasra numbers, sacred-site cues, and claimant name cues (`Shri`, `Smt`, `S/o`, `W/o`, `D/o`, `Claimant:`).
- **Safe Exports**: Offline `.md`, `.csv` (formula-injection protected), and `.json` downloads mask reference numbers and redact free-text fields by default.

## Translation Review Expectations

- English (`en`) is aligned with statutory terminology (`Form A` / `IFR`, `Form B` / `CR`, `Form C` / `CFR`).
- Hindi (`hi`), Marathi (`mr`), and Odia (`or`) strings and glossary terms carry explicit review statuses (`needs_local_check` or `pending_review`) and should be reviewed by qualified local contributors against state-issued forms before being promoted to `verified`.

## Configuration & Verification

No environment variables or backend keys are required. All functionality works client-side and offline.

```bash
npx vitest run src/features/forestRightsHearingWorkspace src/learn/LearnRoutes.test.jsx
npx eslint src/features/forestRightsHearingWorkspace src/learn/routes/forest-rights-hearing-workspace.js
npm run lint:security
npm run build
```
