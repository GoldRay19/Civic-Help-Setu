# Environmental Clearance Public Hearing Notice and Comment Preparation (`#6955`)

## Scope & Non-Goals
Civic Help Setu provides an **information and navigation aid only**. This workflow:
- Helps residents navigate **Central, State/UT, District, and Local-Body** authorities for Environmental Clearance (EC) public hearings under **EIA Notification, 2006 (S.O. 1533(E), Paragraph 7 & Appendix IV)**.
- Supports notice completeness self-checks, document preparation checklists, process-stage understanding, source-freshness inspection, privacy-safe comment drafting, local correction reporting, and safe non-emergency escalation routing.
- **Does NOT** publish official notices, accept or forward public comments, make legal determinations, act as an emergency dispatch system, or guarantee any regulatory outcome.

## Route & Zero-Conflict Architecture
- **Route:** `/learn/ec-public-hearing-notice-comment-prep`
- **Route registry file:** [`src/learn/routes/ec-public-hearing-notice-comment-prep.js`](../src/learn/routes/ec-public-hearing-notice-comment-prep.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; zero modifications to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, `src/locales/*`, `firebase/firestore.rules`, or `sensitiveStorageGuardService.js`).
- **Feature directory:** [`src/features/ecPublicHearingNoticeCommentPrep/`](../src/features/ecPublicHearingNoticeCommentPrep/)
  - `schema.js` — Enums, strict calendar ISO date validation, HTTPS official-host allowlist, and validators for official sources, comment preparation drafts, and correction reports.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds EC-hearing redaction (survey/khasra/gat/plot numbers, PARIVESH/SEIAA proposal IDs, decimal & DMS coordinates, IFSC/UPI/bank/card/OTP details), reference masking (last 4 alphanumeric characters only), safe external link helpers, and CWE-1236 CSV formula neutralization.
  - `catalog.js` — Verified `official_reference` sources (only HTTPS hosts already indexed in this repository), 4-tier routing across Central, State/UT (Maharashtra, Karnataka, Tamil Nadu, Gujarat, Kerala, NCT of Delhi, plus explicit `unlisted` fallback), District, and Local-Body contexts (Gram Panchayat, Urban Local Body, Fifth Schedule/PESA), Category A/B1/B2/unknown decision points, process stages, checklist items, safe escalation ladder, and strictly separated `illustrative_demo` edge-case records.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy and EC glossary.
  - `engine.js` — Pure UTC freshness evaluation, catalog health metrics, 4-tier authority resolution, neutral notice readiness self-check (including 30-day span check without legal determination), source filtering, redacted formatted comment builder, formula-safe CSV export, and printable summary builder.
  - `storage.js` — Local-only persistence (`chs_ec_public_hearing_prep_v1`) with pre-save redaction, masked-only references, corrupt-storage recovery, and in-memory fallback.
  - `GuidedPanels.jsx` — Accessible UI panels for authority routing & decision points, notice self-check & checklist, stages & escalation, privacy-safe comment prep studio, official sources & data quality, and correction reporting.
  - `EcPublicHearingNoticeCommentPrep.jsx` — Responsive 6-tab workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with skip link, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), live-region announcements, offline detection, language toggle (`en`/`hi`), and loading/empty/error+retry view states.
  - `workspace.css` — Mobile-first responsive CSS with light/dark mode support, `:focus-visible`, 44px touch targets, `prefers-reduced-motion`, and `@media print`.

## Data Flow & Privacy Guarantees
```text
User Input (Comment Draft / Proposal Ref / Notice Check / Correction Draft)
  -> Client-side Validation (schema.js)
  -> Live Sensitive-Data Detection & Warning (privacy.js)
  -> Automatic Redaction (privacy.js -> dataMinimization.js & safeContent.js)
  -> Proposal / Notice Reference Masking (last 4 alphanumeric chars only)
  -> Browser Local Storage Only (chs_ec_public_hearing_prep_v1) or in-memory fallback
  -> Zero Network Transmission / Zero Server Upload
```
- **Protecting sensitive submissions:** Defaults to **Collective / community group representation** framing so residents facing local pressure or retaliation risks avoid exposing individual identities unnecessarily.
- **No hidden submission:** Saving a draft or correction report never transmits data to any government portal or third-party server. Users can clear all local data anytime with one button.

## Source Provenance, Freshness & Maintenance
Every `official_reference` record displays at point of use:
- `authority`
- `sourceUrl` (strict HTTPS allowlist in `schema.js`)
- `lastVerifiedDate` (`YYYY-MM-DD` or `null` when unverified)
- `geography`
- `ruleVersion`

| Tier | Age (UTC Days vs. `REFERENCE_DATE`) | Maintainer Action |
| --- | --- | --- |
| Fresh | `0–90` days | Routine monitoring |
| Aging | `91–180` days | Queue re-verification on official portal |
| Stale | `> 180` days | Re-verify immediately before citing procedures |
| Unverified | `null` or invalid/future date | Confirm live URL and record verification date |

### Maintenance Guidelines
1. **Updating URLs:** Only add HTTPS `.gov.in` / `.nic.in` hosts to `ALLOWED_OFFICIAL_HOSTS` after confirming the official authority domain. Never guess unverified State/UT URLs — leave unlisted states on the `unlisted` fallback.
2. **Recording verification dates:** Update `lastVerifiedDate` **only** after manually checking the live target page. Do not bump dates in bulk.
3. **Preserving edge-case separation:** Keep fictional workflow demos (`incomplete`, `conflicting`, `unavailable`, `outdated`, `superseded`) strictly inside `ILLUSTRATIVE_EDGE_CASES` with `dataKind: 'illustrative_demo'`.

## Correction Reporting Workflow
Users can draft structured correction reports in the **Correction Reports** tab for:
- `broken_link`
- `outdated_rule`
- `wrong_authority`
- `conflicting_info`
- `missing_document`
- `accessibility_issue`

Drafts are auto-redacted and stored locally on-device so reporters can copy clean, PII-free details into the repository's GitHub issue tracker for maintainer verification.

## Verification
```bash
npx vitest run src/features/ecPublicHearingNoticeCommentPrep src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```
