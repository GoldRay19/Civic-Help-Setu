# Emergency Migrant-Worker Shelter, Wage Support & Return-Travel Navigator (`#8099`)

## Route & Scope

Auto-discovered Learn route mounted automatically via `src/learn/LearnRoutes.jsx` (no edits to `src/App.jsx` or any shared files):

- **Route:** `/learn/emergency-migrant-worker-shelter-wage-travel-navigator`
- **Route manifest:** [`src/learn/routes/emergency-migrant-worker-shelter-wage-travel-navigator.js`](../src/learn/routes/emergency-migrant-worker-shelter-wage-travel-navigator.js)

This tool is an **independent informational navigator** — not a government portal, ticket booking platform, legal determination, or emergency dispatch service.

## Acceptance Criteria Mapping

1. **State & district jurisdiction guidance with verified contacts:**
   - Covers 4 tiers (`central`, `state`, `district`, `local_body`) across 12 mapped states/UTs plus an honest `other_fallback` profile.
   - Distinguishes State-sphere worksites (District Labour Office / Inspector-cum-Facilitator) from Central-sphere worksites (`samadhan.labour.gov.in` for railways, mines, ports, oilfields, central PSUs, national highways).
   - Verified official HTTPS links only (strict `ALLOWED_OFFICIAL_HOSTS` allowlist) and sanitized `tel:` links (`112`, `1077`, `1070`, `181`, `1098`, `139`, `14434`, `14445`, `14461`, `15100`).
2. **Required documents & alternatives when unavailable:**
   - Covers all 5 core pathways (`shelter`, `wage_grievance`, `legal_aid`, `transport`, `food_relief`) with copies-only guidance and lawful alternatives when documents are lost, damaged, withheld by an employer/contractor, or unavailable.
   - Includes a local non-identity preparation checklist.
3. **Do not collect identity documents or publish worker lists:**
   - Zero `<input type="file">`, zero Aadhaar/PAN/passport/visa/immigration/bank fields, and zero worker-list publishing features.
   - `privacy.js` reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` to strip forbidden keys, redact PII/immigration IDs/worker-list patterns, enforce allowlisted HTTPS URLs, and apply CWE-1236 CSV formula neutralization.
   - Memory-only by default (`consent: false`); opt-in browser persistence (`chs_emergency_migrant_navigator_v1`) stores only non-identity navigation selections and **never** persists free-text notes or rumour-check inputs.
4. **Clearly distinguish confirmed services from unverified submissions:**
   - Confirmed official records (`recordKind: 'confirmed_official'`) and unverified submissions (`recordKind: 'unverified_submission'`, `isIllustrativeExample: true`) are stored in separate arrays, rendered in separate tabs/panels, carry non-color-only badges (`[CONFIRMED OFFICIAL]`, `[STALE — VERIFY]`, `[UNVERIFIED SUBMISSION]`, `[DISPUTED / RUMOUR ALERT]`, `[EXPIRED NOTICE]`), and block outbound links on unverified items.
   - Includes a client-side private rumour/notice safety checker (`isPublicView: false`, never published).
   - `Confirmed CSV` export includes confirmed official catalog entries only.
5. **Multilingual UI:**
   - English (`en`), Hindi (`hi`), Bengali (`bn`), and Marathi (`mr`).

## Files Added

- `src/learn/routes/emergency-migrant-worker-shelter-wage-travel-navigator.js`
- `src/features/emergencyMigrantSupportNavigator/schema.js`
- `src/features/emergencyMigrantSupportNavigator/privacy.js`
- `src/features/emergencyMigrantSupportNavigator/catalog.js`
- `src/features/emergencyMigrantSupportNavigator/storage.js`
- `src/features/emergencyMigrantSupportNavigator/translations.js`
- `src/features/emergencyMigrantSupportNavigator/engine.js`
- `src/features/emergencyMigrantSupportNavigator/NavigatorPanels.jsx`
- `src/features/emergencyMigrantSupportNavigator/EmergencyMigrantSupportNavigator.jsx`
- `src/features/emergencyMigrantSupportNavigator/workspace.css`
- `src/features/emergencyMigrantSupportNavigator/engineAndPrivacy.test.js`
- `src/features/emergencyMigrantSupportNavigator/EmergencyMigrantSupportNavigator.test.jsx`
- `src/features/emergencyMigrantSupportNavigator/EmergencyMigrantSupportNavigator.ssr.test.jsx`
- `docs/issue-8099-emergency-migrant-worker-navigator.md`

## Known Caveats & Verification

- Uttar Pradesh (`uplabour.gov.in` / `upbocw.in`) last verified date is `2026-04-10`, so it is transparently flagged `[STALE — VERIFY]` (>180 days).
- Live bed availability, train seat availability, and district office hours are not fetched live; users confirm directly via `1077`, `139`, `14461` (Delhi), or local offices.
- Verify statutory Code commencement status locally (Code on Wages, 2019 & OSH Code, 2020 vs. legacy transition circulars).

```bash
npx vitest run src/features/emergencyMigrantSupportNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyMigrantSupportNavigator src/learn/routes/emergency-migrant-worker-shelter-wage-travel-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyMigrantSupportNavigator src/learn/routes/emergency-migrant-worker-shelter-wage-travel-navigator.js
npm run build
```
