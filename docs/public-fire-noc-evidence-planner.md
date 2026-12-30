# Public Fire NOC Application, Renewal and Building Compliance Evidence Planner (`#6456`)

## Route & Zero-Conflict Structure
- **Auto-discovered route:** `/learn/public-fire-noc-evidence-planner`
  - Registry file: [`src/learn/routes/public-fire-noc-evidence-planner.js`](../src/learn/routes/public-fire-noc-evidence-planner.js)
  - Auto-loaded by `src/learn/LearnRoutes.jsx` with zero edits to shared routing, navbar, or existing fire-safety pages.
- **Feature directory:** [`src/features/publicFireNocEvidencePlanner/`](../src/features/publicFireNocEvidencePlanner/)
  - `schema.js` — Schema constants (`SCHEMA_VERSION = 1`, `RULE_VERSION`, `STALE_AFTER_DAYS = 180`, `LIVE_INTEGRATION = false`), real-calendar ISO date validation, strict HTTPS `.gov.in` / `.nic.in` URL validation, and input/storage validators.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`); adds Fire NOC/property/financial identifier redaction, last-4 tracking reference masking, upload-key stripping, and CSV formula-injection neutralization.
  - `catalog.js` — Source-backed catalog of verified `.gov.in` / `.nic.in` government portals (Central + Delhi NCT, Maharashtra, Karnataka, Tamil Nadu, Telangana, Uttar Pradesh, Gujarat AMC limits, and explicit `other_unlisted` fallback), 4 district/department scopes, 5 workflow goals, NBC 2016 Group A–J + mixed-use + unsure occupancies, height bands, role-tagged evidence items, 3 synthetic `illustrative_sample` scenarios, and plain-language glossary.
  - `engine.js` — Pure, deterministic planner computing authority routing, official form references, tailored evidence checklists, staleness flags (`>180` days), unavailable/conflicting warnings, rectification draft validation, privacy-safe local notes, and `.txt` / `.json` / `.csv` exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_public_fire_noc_evidence_planner_v1`) with pre-save redaction, upload-key stripping, session-only privacy mode toggle, and structured corrupted-JSON recovery errors.
  - `PlannerPanels.jsx` — Accessible UI panels reusing `EmptyState` from `src/components/common/AsyncStatePanel.jsx`.
  - `PublicFireNocEvidencePlanner.jsx` — Main workspace reusing `StandardPageHeader`, `LoadingState`, and `ErrorState`.
  - `workspace.css` — Mobile-first styles (`pfn-` prefix), `>=44px` touch targets, non-color-only text badges, distinct official vs. unverified dashed containers, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

## Guidance vs. Technical Certification & Safety Boundaries
- **No submissions or eligibility determinations:** Civic Help Setu performs zero live government portal requests (`LIVE_INTEGRATION = false`), does not submit Fire NOC applications/renewals/rectification reports, and does not verify eligibility or physical safety.
- **Explicit 3-role separation:** Every checklist item, pathway step, and rectification draft separates:
  1. `owner_preparation` — Documents and checks an owner/occupier can gather locally.
  2. `licensed_professional` — Technical drawings, hydraulic calculations, and statutory certificates (e.g., Form B in Maharashtra) requiring a registered architect, fire-protection engineer, or licensed agency.
  3. `competent_authority` — Statutory inspection, deficiency/show-cause memos, and official grant/renewal/closure decisions issued solely by the jurisdictional Fire Officer.
- **Emergency-first:** Prominent `101` / `112` banner with active-hazard checkboxes triggering an immediate `role="alert"` callout.
- **Traceable, honestly dated sources:** Every source displays URL, authority, jurisdiction scope, effective date, last-verified date, and freshness badge (`[VERIFIED]`, `[OUTDATED]`, `[INCOMPLETE]`, `[CONFLICTING]`, `[UNAVAILABLE]`). Unverified fees and district timelines are left `null` rather than invented.

## Privacy-Safe Sample Data
Three synthetic scenarios are built in (`dataKind: 'illustrative_sample'`), using no real addresses, owner names, phone numbers, or docket IDs:
1. High-Rise Residential Renewal & Form B (Maharashtra)
2. Clinic / Hospital Rectification Report (Delhi NCT)
3. Unlisted District / Unavailable Portal Edge Case

## Verification Commands
```bash
npx vitest run src/features/publicFireNocEvidencePlanner src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicFireNocEvidencePlanner src/learn/routes/public-fire-noc-evidence-planner.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicFireNocEvidencePlanner src/learn/routes/public-fire-noc-evidence-planner.js
npm run build
```
