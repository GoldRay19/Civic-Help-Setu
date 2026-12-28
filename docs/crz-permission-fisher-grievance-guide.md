# Coastal Regulation Zone Permission and Fisher Community Grievance Guide (`#6956`)

## Scope & Boundaries
Civic Help Setu provides an **information and navigation aid only**. This workflow:
- Helps coastal residents and fisher communities identify the correct **Central, State/UT, District, and Local-Body** authority.
- Supports private document preparation, process-stage understanding, source-freshness checks, and safe escalation routing.
- **Does NOT** deliver or approve any government service, make parcel-level legal determinations, dispatch emergency assistance, accept/forward official grievances, or guarantee any regulatory or compensation outcome.

## Route & Architecture (Zero-Conflict Auto-Discovery)
- **Route:** `/learn/crz-permission-fisher-grievance-guide`
- **Route registry file:** [`src/learn/routes/crz-permission-fisher-grievance-guide.js`](../src/learn/routes/crz-permission-fisher-grievance-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, `src/locales/*`, or `firebase/firestore.rules`).
- **Feature directory:** [`src/features/crzPermissionFisherGrievanceGuide/`](../src/features/crzPermissionFisherGrievanceGuide/)
  - `schema.js` — Enums, strict ISO calendar date validation, HTTPS official-host allowlist, and validators for official sources, local case drafts, and correction reports.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds CRZ/fisher redaction (survey/plot/khasra IDs, vessel registration, harbour passes, personal name refs, OTPs, credentials, bank/IFSC/UPI/cards, decimal & DMS coordinates), reference-code masking (last 4 characters only), safe URL/tel helpers, and CWE-1236-safe CSV neutralization.
  - `catalog.js` — Verified `official_reference` sources, 4-tier coastal State/UT profiles (+ `unlisted` / Island UT fallback), track metadata, process stages, tailored document checklists, safe escalation ladder, and strictly separated `illustrative_demo` edge-case records (`incomplete`, `conflicting`, `unavailable`, `outdated`, `superseded`).
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy and coastal civic glossary.
  - `engine.js` — Pure UTC freshness evaluation, catalog health summary, 4-tier authority resolution, source filtering, redacted printable summary builder, and formula-safe CSV checklist export.
  - `storage.js` — Local-only persistence (`chs_crz_permission_fisher_grievance_v1`) with pre-save redaction, masked-only references, corrupt-storage recovery, and in-memory fallback.
  - `GuidedPanels.jsx` — Accessible UI panels for authority routing, document preparation, stages & escalation, source freshness & data quality, private local case prep, and correction-report drafting.
  - `CrzPermissionFisherGrievanceGuide.jsx` — Responsive 6-tab workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), skip link, live region announcements, offline detection, and loading/empty/error/retry states.
  - `workspace.css` — Mobile-first styles with dark/light variable fallbacks, `:focus-visible`, 40–44px interactive targets, `prefers-reduced-motion`, and `@media print`.

## Data Flow & Privacy Guarantees
```text
User Input (Note / Ref Code / Checklist / Correction Draft)
  -> Client-side Validation (schema.js)
  -> Sanitization & PII/Parcel/Vessel Redaction (privacy.js -> dataMinimization.js & safeContent.js)
  -> Reference Masking (last 4 chars only)
  -> Local Browser Storage Only (chs_crz_permission_fisher_grievance_v1) or in-memory fallback
  -> Zero Network Transmission / Zero Server Upload
```
- **Sensitive submission protection:** Encourages collective written representations (e.g., via registered fisher societies/cooperatives) where local retaliation risk exists, and explicitly warns against entering personal IDs, financial info, parcel numbers, or coordinates.
- **No silent auto-submission:** Saved notes and correction drafts stay strictly on-device until the user chooses to copy/print/export them.

## Source Provenance & Freshness Maintenance
Every `official_reference` entry carries:
- `authority` (issuing department/body)
- `sourceUrl` (strict HTTPS allowlist: verified `.gov.in`, `.nic.in`, `.res.in` domains indexed in Civic Help Setu)
- `lastVerifiedDate` (`YYYY-MM-DD`, evaluated via UTC date math)
- `geography` (Central/All-India or State/UT scope)
- `ruleVersion` (e.g., `G.S.R. 37(E)`, `S.O. 5495(E)`, transitional 2011 CZMP notes, Citizen's Charter revision markers)

| Tier | Freshness Threshold | Expected Action |
| --- | --- | --- |
| Fresh | `0–90` days | Routine monitoring |
| Aging | `91–180` days | Queue re-verification on official portal |
| Stale | `> 180` days or `null` | Flag warning badge at point of use; re-verify URL, rule version & contacts |

## Correction Reporting Workflow
1. Open the **6. Report Correction** tab in the guide.
2. Select the affected source entry, issue type (`outdated_rule`, `broken_link`, `wrong_authority`, `conflicting_info`, `missing_document`, or `accessibility_issue`), optional official HTTPS evidence URL, and a concise non-personal description.
3. Saving stores a **redacted local correction draft** on-device. Submit it manually via the repository's GitHub issue tracker for maintainer verification against the official `.gov.in` / `.nic.in` / `.res.in` source before updating `catalog.js` and its `lastVerifiedDate`.

## Verification Commands
```bash
npx vitest run src/features/crzPermissionFisherGrievanceGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/crzPermissionFisherGrievanceGuide src/learn/routes/crz-permission-fisher-grievance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/crzPermissionFisherGrievanceGuide src/learn/routes/crz-permission-fisher-grievance-guide.js
npm run build
```
