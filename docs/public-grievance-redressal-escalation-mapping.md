# Public Grievance Redressal Escalation and Department Mapping Engine (`#7307`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-grievance-redressal-escalation-mapping`
  - Registry file: [`src/learn/routes/public-grievance-redressal-escalation-mapping.js`](../src/learn/routes/public-grievance-redressal-escalation-mapping.js) (auto-loaded by `src/learn/LearnRoutes.jsx`, so shared files such as `src/App.jsx` and `Navbar.jsx` remain untouched).
- **Feature directory:** [`src/features/publicGrievanceRedressalMapping/`](../src/features/publicGrievanceRedressalMapping/)
  - `schema.js` — Strict validators for ISO calendar dates, HTTPS-only URLs (no credentials), official sources, citizen intake, follow-up entries, and administrator mapping rules.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for OTPs, vehicle numbers, IFSC/UPI, house/flat numbers, bank accounts, and complaint reference IDs; includes CSV formula-injection escaping.
  - `catalog.js` — Versioned seed catalog (`v2.1.0` active, `v2.0.0` archived snapshot), official HTTPS source registry, state/UT profiles, complaint categories, multi-tier escalation ladders, and transparent illustrative edge cases (`stale`, `conflicting`, `expired`).
  - `engine.js` — Deterministic keyword classifier, source freshness evaluator (`>180 days` stale detection), jurisdiction-aware routing engine, unsupported/conflicting/expired routing guards, escalation tier recommendation, privacy-safe draft generator, versioned rule updater, rollback, and JSON/CSV exporters.
  - `storage.js` — Safe `localStorage` persistence with pre-save redaction, corruption recovery, and in-memory fallback (separate citizen & admin sandbox keys).
  - `translations.js` — Plain-language status/locality/stage labels and civic redressal glossary.
  - `NavigatorPanels.jsx` — Citizen panels for routing results, conflict/expired/unsupported guards, evidence checklists, local follow-up logs, official source freshness registry, and glossary.
  - `AdminMaintenancePanel.jsx` — Local browser-sandbox administrator experience for adding/updating versioned rules with strict provenance validation, inspecting version history, rolling back snapshots, resetting factory defaults, and exporting JSON patches.
  - `PublicGrievanceRedressalMapping.jsx` — Accessible, responsive main page reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `ErrorState`, `EmptyState`).
  - `workspace.css` — Mobile-first styles, non-color-only badges, `:focus-visible` outlines, 44px minimum touch targets, `prefers-reduced-motion`, and print support.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with DARPG, CPGRAMS, or any central, state, or local government body. Nothing entered here is sent to any government portal.
2. **No live status integration:** Portal links direct users to official government websites. This engine does not scrape portals, authenticate users, or display live complaint statuses.
3. **No invented fees or SLAs:** Fees and statutory/charter deadlines are marked *"Not verified — check official portal"* unless backed by a verified official source notification.
4. **Preventing unsupported routing:**
   - Private civil/neighbor/property disputes refuse civic department assignment and refer users to NALSA free legal aid.
   - Unmapped jurisdictions and Cantonment areas without verified rules pause routing rather than guessing a municipal authority.
   - Immediate life/safety hazards redirect directly to `112` / `108` / `101` / `100`.
   - `conflicting` rules (e.g., stormwater drain overlap) block single-department auto-routing and show candidate authorities + coordination steps.
   - `expired` rules (e.g., legacy district email demo) block routing to retired links.
5. **Local administrator sandbox:** Edits made in the *Admin Maintenance* tab persist only in the user's browser (`localStorage`) so maintainers and contributors can test rule updates, version bumps, and rollbacks safely without modifying production data.
6. **Illustrative edge-case markers:** `src-up-jansunwai` (`2026-04-12`) demonstrates automatic `>180 days` stale detection relative to `2026-12-29`; `src-stormwater-conflict-example` and `src-legacy-expired-example` are explicitly tagged `dataKind: 'illustrative_edge_case'`.

## Update, Verification & Rollback Procedures
1. **Review cycle:** Audit every official source URL, portal status, jurisdiction note, and eligibility wording every **180 days** (update `lastVerifiedDate`, `dataStatus`, and semantic version).
2. **Handling unavailable/conflicting sources:** Mark `dataStatus` as `'stale'`, `'conflicting'`, `'expired'`, or `'unavailable'` instead of inventing replacement URLs or deleting caveats.
3. **Drafting updates:** Use the *Admin Maintenance* tab to test the proposed rule locally, validate HTTPS provenance and required change note, verify citizen routing results and escalation tiers, and click *Export JSON Patch* to review the diff before updating `catalog.js` in a PR.
4. **Rollback:** In the *Admin Maintenance* tab, use *Rollback to vX.Y.Z* to restore a prior immutable snapshot immediately, or click *Reset Factory Catalog* to revert local browser overrides.
5. **Production rollback:** Revert the PR/commit touching `src/features/publicGrievanceRedressalMapping/`, `src/learn/routes/public-grievance-redressal-escalation-mapping.js`, and this document.

## Official Sources Referenced (`2026-12-29`)
- CPGRAMS (DARPG): `https://pgportal.gov.in/`
- DARPG Policy Portal: `https://darpg.gov.in/`
- Maharashtra Aaple Sarkar Grievance Portal: `https://grievances.maharashtra.gov.in/`
- Maharashtra RTS Portal: `https://aaplesarkar.mahaonline.gov.in/`
- Delhi PGMS: `https://pgms.delhi.gov.in/`
- Karnataka Janaspandana (IPGRS): `https://ipgrs.karnataka.gov.in/`
- Tamil Nadu CM Helpline (Mudhalvarin Mugavari): `https://cmhelpline.tnega.org/`
- Uttar Pradesh Jansunwai (marked stale): `https://jansunwai.up.nic.in/`
- Gujarat SWAGAT: `https://swagat.gujarat.gov.in/`
- Rajasthan Sampark: `https://sampark.rajasthan.gov.in/`
- West Bengal Portal: `https://wb.gov.in/`
- NALSA (Free Legal Aid Referral): `https://nalsa.gov.in/`
- National Consumer Helpline (NCH): `https://consumerhelpline.gov.in/`
- Ministry of Power: `https://powermin.gov.in/`

## Verification Commands
```bash
npx vitest run src/features/publicGrievanceRedressalMapping src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicGrievanceRedressalMapping src/learn/routes/public-grievance-redressal-escalation-mapping.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicGrievanceRedressalMapping src/learn/routes/public-grievance-redressal-escalation-mapping.js
npm run build
```
