# Urban Tree Census, Pruning Permission and Citizen Objection Register (#6087)

## Purpose & Non-Duplication
This feature provides an independent, source-linked register of municipal tree inventories/censuses, pruning and felling permission channels, public notices, and citizen objection routes separated strictly by jurisdiction tier (`national`, `state`, `district`, `municipal`, `agency`).

It **complements without duplicating** existing Civic Help Setu workspaces and cross-links to them:
- `/tree-health` (`TreeHealthInventory`) — tree health inspections and work orders
- `/tree-plantation-survival` (`TreePlantationSurvivalWorkspace`) — compensatory plantation survival tracking
- `/services/tree-permission-guide` (`TreePermissionGuidePage`) — statutory overview and protected species
- `/public-tree-permission-guide` (`PublicTreePermissionGuidePage`) — hazard vs pruning vs felling guide
- `/public-street-tree-hazard-reporting` (`StreetTreeHazardReportingWorkspace`) — street tree hazard reporting

## Routes
- Primary: `/urban-tree-census-register`
- Aliases: `/tree-census-register`, `/tree-objection-register`

## Key Modules
- Data: `src/data/urbanTreeCensusData.js`
- Service / validation / governance: `src/services/urbanTreeCensusService.js`
- Consent-gated storage: `src/services/urbanTreeCensusStorage.js` (`chs_urban_tree_census_v1`)
- Reusable card component: `src/components/urbanTreeCensus/TreeCensusRecordCard.jsx`
- Page & CSS: `src/pages/UrbanTreeCensusRegisterPage.jsx`, `src/pages/UrbanTreeCensusRegisterPage.css`

## Source Provenance & Freshness Rules
- All confirmed official portal URLs in initial records reuse sources already recorded in `src/data/treeProtectionData.js`:
  - `https://forest.delhigovt.nic.in` / `https://forest.delhigovt.nic.in/tree-felling-permission`
  - `https://bbmp.gov.in/forest.html`
  - `https://www.mcgm.gov.in/irj/portal/anonymous/qlgarden`
  - `https://pmc.gov.in` / `https://pmc.gov.in/en/tree-cutting-permission`
  - `https://chennaicorporation.gov.in/gcc/online-services`
  - `https://tsbpass.telangana.gov.in` / `https://forests.telangana.gov.in`
- Unconfirmed datasets (such as ward-level GeoJSON exports) leave `sourceUrl` empty and are explicitly marked `unavailable` rather than inventing endpoints.
- Default staleness window: `180` days (`DEFAULT_STALE_DAYS`). Records older than this threshold are flagged `stale` automatically.
- Changes preserve `amendmentHistory` and record a hash-chained audit trail guarded by `urbanTreeCensus.review` and `urbanTreeCensus.audit` (admin-only).

## Privacy & Integrity Guardrails
- User-entered notes are always labelled `USER-ENTERED NOTE — NOT OFFICIAL STATUS`.
- Local persistence is disabled until the user explicitly grants consent, isolated per account scope, and supports immediate clear or full purge on consent withdrawal.
- Automated regex checks block and redact passwords, OTPs, 12-digit ID/Aadhaar-like numbers, PAN, IFSC, bank account numbers, JWT tokens, email addresses, and phone numbers.

## Verification
```bash
npx vitest run src/services/urbanTreeCensusService.test.js src/services/urbanTreeCensusStorage.test.js src/pages/UrbanTreeCensusRegisterPage.test.jsx tests/urban-tree-census-regression.test.jsx src/services/accessControl.test.js
npm run lint
npm run build
```
