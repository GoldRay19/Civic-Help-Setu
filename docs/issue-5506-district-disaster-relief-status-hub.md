# District Disaster Relief Compensation Application Status and Missing Document Resolution Hub (#5506)

## Existing Route and Conflict-Free Scope

Issue `#5506` hardens and extends the existing `/learn/district-disaster-relief-status-hub`
learning workspace (`src/learn/routes/district-disaster-relief-status-hub.js` and
`src/features/disasterReliefStatusHub/`), originally added for `#5486`.
Reusing the existing auto-discovered learning route avoids duplicate pages and leaves shared shell
files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, `src/locales/*.json`,
and `.gravitas/contract.json`) untouched to eliminate merge conflicts.

## Safeguards & Acceptance Criteria Coverage

1. **No compensation calculation or promise (`engine.js`, `Navigator.jsx`)**:
   - Enforces `ALLOW_COMPENSATION_CALCULATION = false`, `ALLOW_ELIGIBILITY_DETERMINATION = false`,
     and `ALLOW_PAYOUT_PROMISE = false` across evaluations and redacted exports.
   - Displays persistent non-calculation notices and never collects claimed monetary amounts.

2. **Strict channel separation (`catalog.js`, `engine.js`, `Navigator.jsx`)**:
   - Clearly distinguishes `immediate_relief`, `ex_gratia` (SDRF/NDRF), `insurance` (PMFBY / private
     insurers / IRDAI), and `other_compensation` in comparison tables, checklists, grievance routes,
     and source cards.
   - `getPrimaryAuthorityOrder` isolates lookup strictly within the selected `channelType`, preventing
     government relief authorities from bleeding into insurance claims or immediate relief.
   - `checkRevisedSchemeOrder` detects both superseded orders and `cross-channel-order` citations.

3. **Verified-guidance checklist, mismatch & inconsistency detection (`engine.js`)**:
   - Covers `flood`, `fire`, `storm`, `crop_damage`, and `dwelling_damage` pathways plus `joint`
     applicant consent, share-match, duplicate-filing, and deceased co-owner heirship checks.
   - `detectSurveyMismatches` flags pathway, severity, unit/plot count, date, and proof mismatches.
   - `detectRecordInconsistencies` flags active statuses without references, survey dates entered
     under `not_requested`, deficiency status without logged notices, disputed surveys without
     re-inspection requests, and active insurance records missing redacted policy summaries.

4. **Offline drafts, low-connectivity & privacy-by-default (`storage.js`, `engine.js`, `Navigator.jsx`)**:
   - Works locally with zero required network calls, supports `localStorage` persistence with
     in-memory fallback when storage is unavailable, detects offline/Save-Data/2G-3G links, and
     provides low-data compact rendering, print layout, `.txt` summary export, and `.json` backup/restore.
   - Blocks bank account numbers, spaced/hyphenated card/Aadhaar numbers, IFSC codes, UPI IDs,
     emails, OTPs, PINs, passwords, and household-sensitive identifiers (`door no`, `house no`,
     `ration card`, `BPL card`) while avoiding false positives on postal `"pin code"` phrases.
   - Refuses to persist raw sensitive inputs into `localStorage`, sanitizes loaded/imported strings
     via `sanitizePlainText`, rejects prototype-polluting JSON keys, and gates exports on explicit
     user review confirmation.

5. **Authority provenance (`catalog.js`, `Navigator.jsx`)**:
   - Every official source record carries `authority`, `jurisdiction`, `effectiveDate`,
     `lastVerified`, `schemeOrderRef`, HTTPS URLs validated with `safeHttpUrl`, and freshness checks
     (`verified`, `stale`, `unverified`), plus an explicit All-India fallback notice for unlisted
     (`OTHER`) districts.

## Verification

- `npx vitest run src/features/disasterReliefStatusHub/ src/learn/LearnRoutes.test.jsx`
- `npx eslint src/features/disasterReliefStatusHub src/learn/routes/district-disaster-relief-status-hub.js`
- `npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disasterReliefStatusHub`
- `npm run build`
