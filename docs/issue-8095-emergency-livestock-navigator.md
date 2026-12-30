# Emergency Livestock Evacuation, Veterinary Referral & Fodder Support Navigator (`#8095`)

## Scope & Safety Boundaries

This standalone, district-level civic navigator is auto-discovered via `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/emergency-livestock-navigator-8095`
- **Route definition:** [`src/learn/routes/emergency-livestock-navigator-8095.js`](../src/learn/routes/emergency-livestock-navigator-8095.js)

Zero pre-existing repository files were modified.

Strict non-goals & safety boundaries:

- **No veterinary diagnosis:** Never provides symptom checking, disease identification, outbreak confirmations, drug names, or dosages.
- **No unsafe animal-handling instructions:** Never advises entering floodwater or fire zones, physically restraining panicked animals, or touching sick/dead animals or birds. Directs emergencies to `112` and veterinary referrals to local government veterinary officers / `1962` (where active).
- **No guarantee or automatic approval:** Does not guarantee mobile unit dispatch, cattle camp space, fodder subsidies, SDRF compensation amounts, or livestock insurance payouts.

## Files Added

- `src/learn/routes/emergency-livestock-navigator-8095.js`
- `src/features/emergencyLivestockNavigator8095/schema.js`
- `src/features/emergencyLivestockNavigator8095/privacy.js`
- `src/features/emergencyLivestockNavigator8095/sources.js`
- `src/features/emergencyLivestockNavigator8095/navigatorEngine.js`
- `src/features/emergencyLivestockNavigator8095/storage.js`
- `src/features/emergencyLivestockNavigator8095/NavigatorPanels.jsx`
- `src/features/emergencyLivestockNavigator8095/EmergencyLivestockNavigator8095.jsx`
- `src/features/emergencyLivestockNavigator8095/workspace.css`
- `src/features/emergencyLivestockNavigator8095/engineAndPrivacy.test.js`
- `src/features/emergencyLivestockNavigator8095/EmergencyLivestockNavigator8095.test.jsx`
- `src/features/emergencyLivestockNavigator8095/EmergencyLivestockNavigator8095.ssr.test.jsx`
- `docs/issue-8095-emergency-livestock-navigator.md`

## Acceptance Criteria Mapping

1. **Verified department contacts & service coverage with timestamps:**
   - Every non-null `officialUrl` is credential-free HTTPS on `ALLOWED_OFFICIAL_HOSTS` and verified inside this repository.
   - Displays `publicationDate` (honestly marked "Date not pinned in source" when `null`), `lastVerifiedDate`, computed age/freshness state, and explicit `link_unavailable`, `partial`, `conflicting`, `outdated_archive`, and `out_of_scope` badges.
   - States with no state-specific entries (including `OTHER`) display national fallback contacts only and never borrow another state's figures or contacts.
2. **Separate official relief notices from public reports:**
   - `partitionByLayer()` and separate UI sections structurally segregate:
     - Section A: **Official Relief Notices & Advisories** (plus historical archived official notices in a nested archive box).
     - Section B: **Public & Broadcaster Reports — NOT Official Orders** (Akashvani news report + redacted local unverified drafts).
   - `buildOfficialCatalogCsv()` structurally rejects broadcaster reports, user-submitted drafts, and private entries.
3. **Documentation & claim pathways using official sources:**
   - Separates four pathways with point-of-use official source links and explicit boundary warnings:
     - Disaster Relief & Livestock Loss Assistance (`SDRF / NDRF`)
     - NLM Livestock Insurance Claim Pathway (`Appendix VI` — noting the printed 15 days vs. 21–25 days conflict and clarifying `"Pashu Aadhaar"` is an animal ear-tag ID, not a person's Aadhaar)
     - Emergency Fodder / Cattle Camp Relief vs. Long-Term Schemes (`NLM Feed & Fodder` vs. `SMAM`)
     - Disease Alert, Mortality & Official Referral Documentation
   - Includes an interactive document readiness checklist with disaster-loss fallback notes.
4. **Low-bandwidth access & privacy-conscious reporting:**
   - Zero images, charts, external fonts, or new npm dependencies.
   - Compact low-bandwidth layout toggle (auto-detecting `navigator.connection.saveData` / `2g` / `slow-2g`) plus one-click copy/download plain-text offline packet (`.txt`, URLs stripped of query/fragment) and `@media print` styling.
   - Memory-only by default (`consentToStoreLocally: false`). Optional opt-in persists only allowlisted non-sensitive settings (`schemaVersion`, `consentToStoreLocally`, `navigatorInput`, `lowBandwidthMode`, `checkedDocIds`) under `chs_livestock_emergency_8095_v1`. Free-text reports, private loss-prep notes, masked references, and correction drafts are never saved to `localStorage`.
   - Automatic PII/credential redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), last-4 reference masking, safety/non-diagnosis caution flagging, and CWE-1236 CSV neutralization.

## Source Caveats

- `sansad.in` and `nlm.udyamimitra.in` are carried over from repository-documented livestock source files (`#2505`, `#2565`) pending maintainer host-allowlist confirmation.
- `ahd.kerala.gov.in` links reflect the repository's 2026-12-24 check marking them `link_unavailable` / historical roster.
- Odisha 2020–21 fodder sheets and Tamil Nadu 2023–24 livestock insurance rate sheets are retained strictly as `archived_official` historical records; rates are not treated as current.

## Verification Commands

```bash
npx vitest run src/features/emergencyLivestockNavigator8095/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyLivestockNavigator8095 src/learn/routes/emergency-livestock-navigator-8095.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyLivestockNavigator8095 src/learn/routes/emergency-livestock-navigator-8095.js
npm run build
```
