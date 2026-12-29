# Public Land Encroachment Record Lookup & Lawful Complaint Pathway (`#6953`)

## Route & Conflict-Free Registration
- **URL:** `/learn/public-land-encroachment-record-lookup`
- **Auto-discovered route file:** [`src/learn/routes/public-land-encroachment-record-lookup.js`](../src/learn/routes/public-land-encroachment-record-lookup.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`. **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale JSON files.
- **Related existing Civic Help Setu guides (cross-linked, not duplicated):**
  - `/land-record-certified-copy-preparation`
  - `/land-map-discrepancy`
  - `/land-mutation-planner`
  - `/learn/land-survey-boundary-notice-workspace`
  - `/learn/village-common-land`
  - `/community-pond-encroachment`
  - `/learn/wetland-encroachment-routing-guide`
  - `/footpath-resolution`
  - `/grievance-department-routing`
  - `/learn/rti-application-transfer-first-appeal-checklist`

## Scope & Non-Impersonation Policy
This workflow is strictly an **information and navigation aid**. It does **not**:
- submit, track, or approve government complaints,
- determine land ownership, plot boundaries, or legal rights,
- dispatch emergency services (always directs urgent safety hazards to `112` / local police / municipal disaster control room), or
- guarantee enforcement outcomes.

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-land-encroachment-record-lookup.js` | Conflict-free route registration loaded by `LearnRoutes.jsx`. |
| `src/features/publicLandEncroachmentRecordLookup/schema.js` | Shared enums (`central`, `state`, `district`, `local_body`), freshness thresholds, and metadata/note validators. |
| `src/features/publicLandEncroachmentRecordLookup/privacy.js` | Allowlisted HTTPS-only URL validator, PII/credential/GPS/party-name detection & redaction, masked reference validation, and CWE-1236 CSV formula neutralization. |
| `src/features/publicLandEncroachmentRecordLookup/catalog.js` | Central, state (MH, KA, TN, UP, DL, MP, OD), district, and local-body profiles, official HTTPS sources with `lastVerifiedDate` and `ruleVersion`, document checklist, 7 lawful stages, status explanations, escalation ladder, cross-links, and illustrative samples. |
| `src/features/publicLandEncroachmentRecordLookup/engine.js` | Deterministic freshness evaluation, jurisdiction routing planner, source filtering, local note validation, redacted correction-draft builder, and offline JSON/CSV/TXT exports. |
| `src/features/publicLandEncroachmentRecordLookup/storage.js` | Versioned browser `localStorage` (`chs.public_land_encroachment_lookup.v1`) with corrupt-payload recovery and SSR/private-mode memory fallback. |
| `src/features/publicLandEncroachmentRecordLookup/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy and land-record glossary. |
| `src/features/publicLandEncroachmentRecordLookup/PathwayPanels.jsx` | Point-of-use `SourceMetadataCard`, filterable directory, document checklist & stages, local tracker & correction-report draft builder, and escalation/glossary panels. |
| `src/features/publicLandEncroachmentRecordLookup/PublicLandEncroachmentRecordLookup.jsx` | Main accessible guided workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, offline detection, compact/print view, and loading/empty/error/retry states. |
| `src/features/publicLandEncroachmentRecordLookup/workspace.css` | Responsive mobile-first styles with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

## Data Flow & Privacy Guarantees
```text
Resident input (jurisdiction selections, masked ref, optional factual notes)
        │
        ▼
Client-side validation & redaction (privacy.js + engine.js)
  • Rejects raw Aadhaar/PAN/phone/long unmasked docket IDs in reference codes
  • Redacts Aadhaar, PAN, email, UPI, phone, OTP/secrets, bank/IFSC, 5+ decimal GPS, labeled private names
  • Neutralizes CSV formula prefixes (=, +, -, @, \t, \r)
        │
        ▼
Browser localStorage only (storage.js — memory fallback if unavailable)
  • Key: chs.public_land_encroachment_lookup.v1
  • No network requests, no analytics payload, no backend storage
  • Strict provenance separation: `user_entered` (`officiallyConfirmed: false`) vs. `illustrative_sample`
```

All official links are checked against `ALLOWED_OFFICIAL_HOSTS` via `safeHttpsUrl` (HTTPS-only, no credentials, no IP literals, no localhost, no URL shorteners).

## Source Maintenance Cadence
Every source entry in `catalog.js` must carry:
- `authority` (issuing department/agency)
- `sourceUrl` (allowlisted `https:` URL)
- `lastVerifiedDate` (`YYYY-MM-DD` or `null` when pending verification)
- `geography` (jurisdiction scope)
- `ruleVersion` (statutory/portal snapshot tag, e.g., `MH-MLRC-1966-r2026.10`)
- `tier` (`central`, `state`, `district`, or `local_body`)
- `fallbackChannel` (offline or alternative office channel)

Freshness thresholds evaluated by `evaluateSourceFreshness()`:
- **Verified:** `≤ 90` days old
- **Aging:** `91–180` days old (caution banner shown)
- **Stale:** `> 180` days old (e.g., `up-bhulekh` at `2026-04-12`)
- **Incomplete:** missing/pending `lastVerifiedDate` (e.g., `mp-bhulekh`)
- **Conflicting:** overlapping custodianship or diverging agency records (e.g., `dl-dlrc`)
- **Unavailable:** portal temporarily unreachable (e.g., `od-bhulekh`)

Maintainers should re-verify every official link at least every **180 days**, update `lastVerifiedDate` and `ruleVersion` in `catalog.js`, and keep stale/incomplete/conflicting/unavailable entries visibly flagged with working offline fallbacks rather than silently deleting guidance.

## Correction Reporting Workflow
1. Open **Tab 4: Tracker & Corrections → Source Correction Report Draft**.
2. Select the `sourceId`, choose the issue type (`outdated_url`, `wrong_authority`, `rule_update`, `missing_district`, or `conflicting_info`), optionally suggest an official `https://` URL, and describe what changed.
3. Click **Prepare redacted correction draft**. The app runs `scanSensitiveText()` and `redactSensitiveText()`, marks `transmitted: false`, and outputs a clean JSON draft.
4. Copy the redacted JSON into a GitHub issue referencing `#6953` / the `sourceId`. Civic Help Setu never transmits correction forms automatically.
5. Maintainers verify the suggested URL against an official `.gov.in` / `.nic.in` domain, update `catalog.js`, bump `CATALOG_RULE_VERSION` if needed, and re-run the verification suite below.

## Verification
```bash
npx vitest run src/features/publicLandEncroachmentRecordLookup src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicLandEncroachmentRecordLookup src/learn/routes/public-land-encroachment-record-lookup.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicLandEncroachmentRecordLookup src/learn/routes/public-land-encroachment-record-lookup.js
npm run build
```
