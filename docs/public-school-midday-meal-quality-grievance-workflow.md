# Public School Midday Meal Quality and Grievance Workflow (`#7330`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-school-midday-meal-quality-grievance-workflow`
  - Registry file: [`src/learn/routes/public-school-midday-meal-quality-grievance-workflow.js`](../src/learn/routes/public-school-midday-meal-quality-grievance-workflow.js)
  - Loaded automatically by `src/learn/LearnRoutes.jsx` without editing shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, `src/locales/*.json`, or `firebase/firestore.rules`) and without modifying existing midday meal modules (`#4289`, `#6490`, `#3172`, `#4824`, `#3279`, `#3338`).
- **Feature directory:** [`src/features/publicSchoolMiddayMealWorkflow/`](../src/features/publicSchoolMiddayMealWorkflow/)
  - `catalog.js` — Verified official `.gov.in` / `.nic.in` sources, 4 concern pathways (`meal_quality`, `irregular_provision`, `hygiene_safety`, `inclusion_barriers`), 4 school management types, 4 oversight tiers (`school`, `local`, `state`, `central`), 7 jurisdiction profiles (Delhi, Himachal Pradesh, Maharashtra, Tamil Nadu, Uttar Pradesh, West Bengal, and unlisted State/UT fallback), adaptive evidence checklist, 5-step follow-up ladder, child-safety rules, glossary, and correction issue types.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) copy.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; redacts child/parent/guardian/teacher names, roll/admission/PEN/APAAR IDs, DOBs, Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/secrets, bank/IFSC/UPI/card numbers, and grievance docket codes; blocks media/photo uploads; masks user-entered reference codes to last 4 characters.
  - `schema.js` — Strict validators for ISO calendar dates, official HTTPS `.gov.in`/`.nic.in` URLs, source records, draft inputs (blocking future dates and disallowed upload keys), and unsent correction notes.
  - `engine.js` — Pure freshness evaluator (`portal_helpline`: 30d, `state_grievance_portal`: 60d, `menu_schedule_notice`: 90d, `statutory_rules`: 180d), jurisdiction/concern/school-type router (with emergency `112`/`108` priority, private-unaided scope boundary, unlisted-state fallback, partial/conflicting caveats, inclusion child-rights escalation, and retaliation-protection tips), adaptive checklist sorting, source filtering & health summary, and redacted `.txt`/`.json` export builders.
  - `storage.js` — Opt-in consent-gated `localStorage` persistence (`chs_public_school_midday_meal_workflow_v1`) with pre-save redaction, one-click consent withdrawal/purge, and safe in-memory fallback.
  - `GuidePanels.jsx` — Accessible UI panels (`StatusBadge`, `RoutingWarnings`, `OversightTiersGrid`, `EvidenceChecklistPanel`, `SourcesExplorerPanel`, `FollowUpRoadmap`, `ChildSafetyPanel`, `GlossaryPanel`, `CorrectionReportPanel`).
  - `PublicSchoolMiddayMealWorkflow.jsx` — Main responsive, keyboard-accessible workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS (`psmm-` prefix), non-color-only text badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Assumptions & Explicit Safeguards
1. **Independent platform:** Civic Help Setu is NOT affiliated with the Ministry of Education, PM POSHAN, FSSAI, NCPCR, or any State Government, does not submit complaints, and does not guarantee outcomes.
2. **No live integration:** No live school serving status or inspection score feed is connected. The illustrative demo entry (`DEMO-LIVE-FEED`) is explicitly labeled `[UNAVAILABLE]`.
3. **Child-identity protection:** Zero fields request student names, roll/admission/PEN/APAAR numbers, photos, medical details, Aadhaar, or parent phone numbers. Free-text summaries are automatically redacted prior to local opt-in persistence or export.
4. **No invented local values:** Unconfirmed publication dates (`null`), district/block/ward contact rosters, state-specific disposal deadlines, and unlisted state portal URLs are flagged as `Not confirmed`, `[INCOMPLETE]`, `[PARTIAL]`, `[CONFLICT]`, `[OUTDATED]`, or `[OUT-OF-SCOPE]`.
5. **Emergency-first rule:** Whenever acute illness or contamination risk is selected, calling `112` / `108` is prioritised before any portal checklist.

## Source Verification & Update Process
1. Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` (HTTPS on `.gov.in` / `.nic.in`, valid ISO `lastVerifiedAt`, `publicationDate` ISO or `null`, valid `tier`, `verificationStatus`, `dataKind`, and `ruleVersion`).
2. `evaluateSourceStatus()` automatically promotes aged records to `[OUTDATED]` based on `FRESHNESS_WINDOW_DAYS` and future-dated records to `[CONFLICT]`.
   - `SRC-INDIACODE-012` (`lastVerifiedAt: 2026-04-10`) intentionally demonstrates automatic `[OUTDATED]` detection relative to `2026-12-29`.
3. When updating a rule or portal link: verify the live official HTTPS source, bump `ruleVersion`, update `lastVerifiedAt`, and re-run the verification commands below.

## Official Sources Linked (Verified 2026-12-25)
- `https://pmposhan.education.gov.in/` · Guidelines PDF (`2022-12-21`) · Parents/SMC Tasting Circular (`publicationDate: null`, `[PARTIAL]`)
- `https://nfsa.gov.in/` · `https://www.indiacode.nic.in/` (`[OUTDATED]` snapshot demo)
- `https://dsel.education.gov.in/` (RTE Act Section 21 / SMC)
- `https://eatrightindia.gov.in/eatrightschool` · `https://foscos.fssai.gov.in/` (`1800-11-2100`)
- `https://pgportal.gov.in/` (CPGRAMS) · `https://rtionline.gov.in/` (`[OUT-OF-SCOPE]` for school registers) · `https://ebaalnidan.nic.in/` (`[OUT-OF-SCOPE]` for routine checks)
- Delhi: `https://www.edudel.nic.in/` · `https://pgms.delhi.gov.in/`
- Himachal Pradesh: `https://mdmhp.nic.in/Grievance/Register` (`[PARTIAL]`) · `https://mdmhp.nic.in/Grievanc/Index/TR` (`[PARTIAL]`) · `https://dit.hp.gov.in/cm-helpline/` (`1100`)
- Maharashtra: `https://education.maharashtra.gov.in/` · `https://aaplesarkar.mahaonline.gov.in/`
- Tamil Nadu: `https://tnschools.gov.in/` (`[CONFLICT]`) · `https://cmcell.tn.gov.in/`
- Uttar Pradesh: `https://basiceducation.up.gov.in/` · `https://jansunwai.up.nic.in/`
- West Bengal: `https://wb.gov.in/` (`[PARTIAL]`)
- Unlisted State/UT fallback: `https://www.india.gov.in/official-website-states-and-union-territories` (`[INCOMPLETE]`)

## Verification Commands
```bash
npx vitest run src/features/publicSchoolMiddayMealWorkflow src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicSchoolMiddayMealWorkflow src/learn/routes/public-school-midday-meal-quality-grievance-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicSchoolMiddayMealWorkflow src/learn/routes/public-school-midday-meal-quality-grievance-workflow.js
npm run build
```
