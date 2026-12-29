# Disaster Relief Household Damage Assessment and Claim Guide (`#7322`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/disaster-relief-household-damage-claim-guide`
  - Registry file: [`src/learn/routes/disaster-relief-household-damage-claim-guide.js`](../src/learn/routes/disaster-relief-household-damage-claim-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`. Zero shared files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, `src/locales/*.json`) are modified, keeping this PR completely conflict-free.
- **Feature directory:** [`src/features/disasterHouseholdDamageClaimGuide/`](../src/features/disasterHouseholdDamageClaimGuide/)
  - `catalog.js` — Static multi-hazard catalog (flood, cyclone, earthquake, landslide, drought/heatwave, fire/lightning), four authority tiers (`central`, `state`, `district`, `local_body`), workflow pathways (`report_damage`, `assessment_visit`, `eligibility_evidence`, `appeal_rejection`), damage types (including tenant/informal dwellings), claim outcomes, 9 jurisdiction profiles (`verified`, `outdated`, `conflicting`, `incomplete`), verified HTTPS `.gov.in` / `.nic.in` sources, `illustrative_demo` records, adaptive checklists, 6 assessment stages, 5-level escalation ladder, indicative eligibility factors, correction categories, and plain-language glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; blocks upload keys and masks Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN, bank/IFSC/UPI, claim/panchnama/FIR/DBT references, and GPS coordinates.
  - `schema.js` — Strict validators for ISO `YYYY-MM-DD` dates, clean HTTPS `.gov.in` / `.nic.in` URLs (rejecting HTTP, non-official hosts, embedded credentials, query/fragment tokens), source records, and correction report inputs.
  - `engine.js` — Pure domain logic for 180-day freshness promotion (`verified` → `outdated`), jurisdiction-aware routing with emergency/claim separation and conflict/mismatch warnings, adaptive checklist generation, stage/escalation provenance attachment, source filtering and health summary counts, redacted `.txt`/`.json` local exports, and unsent local correction report drafts.
  - `storage.js` — Consent-gated `localStorage` draft persistence (`chs_disaster_household_damage_claim_guide_v1`) with zero writes before explicit opt-in, automatic pre-save redaction, one-click purge on withdrawal, and in-memory fallback.
  - `GuidePanels.jsx` — Modular accessible UI panels (`StatusBadge`, `SafeOfficialLink`, `ProvenanceMeta`, `EvidenceChecklistPanel`, `AssessmentStagesPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `DisasterHouseholdDamageClaimGuide.jsx` — Main responsive, keyboard-accessible workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Assumptions & Safeguards
- **Independent informational platform:** Civic Help Setu is NOT affiliated with any government agency, cannot submit claims, cannot schedule assessments, cannot show live claim/DBT payout status, and never guarantees eligibility or relief outcomes.
- **Emergency vs. Claim Separation:** Immediate life-safety help (rescue, shelter, water, medical care via **112** and NDMA SACHET alerts) is kept visually and logically distinct from post-event household damage claims.
- **No fabricated values:** Rupee relief amounts, uniform filing deadlines, local phone numbers, and office schedules are intentionally **not** hardcoded because they change per State/UT and disaster notification.
- **Official-source provenance:** Every rule, fee disclosure, deadline disclosure, authority tier, hazard note, checklist item, stage, escalation step, and glossary entry links to a validated official source record with geography, rule version, and `lastVerifiedAt`.
- **Transparent uncertainty:**
  - `[VERIFIED]` — official HTTPS `.gov.in` / `.nic.in` source reviewed within 180 days.
  - `[OUTDATED]` — source older than 180 days from `GUIDE_META.referenceDate` (e.g., NCT of Delhi entry automatically promoted from `verified` to `outdated`).
  - `[CONFLICT]` — multiple official domains/circulars differ (e.g., `rahat.up.gov.in` vs. `rahat.up.nic.in`, tenant vs. owner norms, or structural house-damage vs. drought/heatwave mismatch).
  - `[INCOMPLETE]` — local deadlines/fees not consolidated here (e.g., Maharashtra, Other State/UT).
  - `[UNAVAILABLE]` — no live claim/PFMS/DBT status integration exists.
- **Privacy minimization:** No file uploads accepted; consent is required before any browser storage write; all notes/exports/correction drafts are automatically redacted.

## Update & Maintenance Process
1. Open the affected record in `src/features/disasterHouseholdDamageClaimGuide/catalog.js`.
2. Confirm the live HTTPS `.gov.in` / `.nic.in` URL (no query parameters or fragments) and issuing authority.
3. Update `ruleVersion`, `lastVerifiedAt` (`YYYY-MM-DD`), and `freshnessState` as needed.
4. Keep non-live examples tagged `dataKind: 'illustrative_demo'`.
5. Run verification commands below before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/disasterHouseholdDamageClaimGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/disasterHouseholdDamageClaimGuide src/learn/routes/disaster-relief-household-damage-claim-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disasterHouseholdDamageClaimGuide src/learn/routes/disaster-relief-household-damage-claim-guide.js
npm run build
```
