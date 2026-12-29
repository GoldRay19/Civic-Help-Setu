# Anganwadi Service Access and Nutrition Entitlement Grievance Guide (`#7331`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/anganwadi-service-access-nutrition-grievance-guide`
  - Registry file: [`src/learn/routes/anganwadi-service-access-nutrition-grievance-guide.js`](../src/learn/routes/anganwadi-service-access-nutrition-grievance-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` without modifying shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), keeping the PR conflict-free.
- **Feature directory:** [`src/features/anganwadiServiceNutritionGuide/`](../src/features/anganwadiServiceNutritionGuide/)
  - `catalog.js` — Verified static catalog grounded in NFSA 2013 (Sections 4, 5, 6, 8, 15, 16 & revised Jan 2023 Schedule II norms) and Mission Saksham Anganwadi & Poshan 2.0: 4 authority tiers (`local_body`, `district`, `state`, `central`), 5 pathways (`centre_access`, `service_eligibility`, `missed_services`, `record_correction`, `escalation_grievance`), 6 core ICDS services, 6 beneficiary categories (including SAM children, PW&LM with ₹6,000 maternity benefit reference, and adolescent girls 14–18 in Aspirational Districts / NER), 11 jurisdiction profiles (including Delhi `[OUTDATED]`, Bihar `[CONFLICT]`, and Tamil Nadu/Other State `[INCOMPLETE]`), official sources, `illustrative_demo` `[UNAVAILABLE]` record, adaptive evidence checklist, process stages, status decoder, tiered escalation ladder, correction issue types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload/photo keys and detects/redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/secrets, bank account/IFSC/UPI/card details, RCH/MCTS/Poshan/ration-card/MCP/beneficiary/grievance IDs, labeled dates of birth, and labeled child/mother/guardian/worker names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS URLs (`.gov.in`, `.nic.in`, and exact official MoWCD hosts `poshantracker.in`, `www.poshantracker.in`, `support.poshantracker.in`), source records, and correction reports.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, jurisdiction/tier/pathway/beneficiary routing, **Entitlement vs. Availability separation**, Adolescent Girl Aspirational District / NER scope check, NFSA Section 8 Food Security Allowance check on missed services/escalation, adaptive checklists, non-binding follow-up milestones, source filtering & health summary, redacted `.txt`/`.json` exports, and local unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_anganwadi_service_nutrition_guide_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, one-click consent withdrawal/purge, and in-memory fallback.
  - `GuidePanels.jsx` — Modular accessible UI panels (`StatusBadge`, `ProvenanceBox`, `EntitlementVsAvailabilityCard`, `EvidenceChecklistPanel`, `FollowUpTrackerPanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `AnganwadiServiceNutritionGuide.jsx` — Responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS (`asng-` prefix), non-color-only text status badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Assumptions & Explicit Scope Boundaries
1. **Entitlement vs. Availability:** Statutory norms (e.g., NFSA Schedule II calorie/protein floors, 25 days/month / 300 days/year benchmark) are displayed strictly separately from live local centre availability (`[UNAVAILABLE] — Not verified live`). Civic Help Setu has no live integration with Poshan Tracker, AWC stock registers, or state ICDS servers.
2. **No Invented Local Rules:** Where State/UT portal HTTPS availability, Food Security Allowance rates, grievance timelines, or district THR distribution days are unverified, outdated, or conflicting, the guide explicitly marks `[INCOMPLETE]`, `[OUTDATED]`, `[CONFLICT]`, or `[UNAVAILABLE]` rather than guessing values.
3. **Adolescent Girls (14–18):** Under Poshan 2.0, targeted nutrition support applies to Aspirational Districts and North-Eastern Region (NER); users outside or unsure are prompted to verify with their CDPO.
4. **Child & Family Privacy:** Zero child names, DOBs, Aadhaar, RCH/MCTS IDs, medical measurements, photos, or file uploads are collected, transmitted, or stored.
5. **Independent Platform:** Civic Help Setu is NOT a government service, filing portal, medical advice service, or outcome guarantee. All external links open official government websites directly with `rel="noopener noreferrer"`.

## Source Maintenance & Update Process
1. **Required Metadata:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS official `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Rule:** `evaluateSourceStatus()` automatically promotes `verified` records older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`, and future-dated records to `[CONFLICT]`.
3. **Handling Missing/Conflicting/Unavailable Data:**
   - Do not fabricate state-specific day limits, allowance amounts, or helpline numbers.
   - Mark pending HTTPS/SLA states as `incomplete` (`[INCOMPLETE]`, e.g., Tamil Nadu HTTP portal variability noted under NIC directory).
   - Mark differing state vs. district instructions as `conflicting` (`[CONFLICT]`).
   - Tag illustrative non-live demos with `dataKind: 'illustrative_demo'` and `freshnessState: 'unavailable'`.
4. **Updating Rules:** Verify the live official HTTPS portal and latest MoWCD / State WCD circular, update `ruleVersion` and `lastVerifiedAt`, and re-run the verification suite below.

## Official Sources Reviewed (`2026-12-29`)
- `https://wcd.gov.in/` — Ministry of Women and Child Development (Saksham Anganwadi & Poshan 2.0)
- `https://pib.gov.in/` — Press Information Bureau (Revised Schedule II NFSA Jan 2023 SNP norms)
- `https://www.indiacode.nic.in/` — India Code (National Food Security Act, 2013 — Sections 4, 5, 6, 8, 15, 16)
- `https://nfsa.gov.in/` — NFSA Official Portal
- `https://www.poshantracker.in/` — Poshan Tracker Official Portal (MoWCD)
- `https://support.poshantracker.in/` — Poshan Tracker Helpdesk & Technical Support (MoWCD)
- `https://pgportal.gov.in/` — CPGRAMS (MoWCD public grievance channel)
- `https://icds.gov.in/` — Maharashtra ICDS Commissionerate
- `https://womenchild.maharashtra.gov.in/` — Maharashtra WCD Department
- `https://balvikasup.gov.in/` — Uttar Pradesh Bal Vikas Seva Evam Pushtahar Vibhag (ICDS)
- `https://dwcd.karnataka.gov.in/` — Karnataka Department of Women and Child Development
- `https://wcd.delhi.gov.in/` — NCT of Delhi WCD Department (flagged `[OUTDATED]` snapshot >180 days)
- `https://state.bihar.gov.in/socialwelfare` — Bihar Social Welfare Department (flagged `[CONFLICT]` schedule check)
- `https://wcd.gujarat.gov.in/` — Gujarat WCD Department
- `https://wcd.rajasthan.gov.in/` — Rajasthan WCD Department
- `https://wcd.kerala.gov.in/` — Kerala WCD Department
- `https://wcd.odisha.gov.in/` — Odisha WCD Department
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory (`[INCOMPLETE]` fallback)

## Verification Commands
```bash
npx vitest run src/features/anganwadiServiceNutritionGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/anganwadiServiceNutritionGuide src/learn/routes/anganwadi-service-access-nutrition-grievance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/anganwadiServiceNutritionGuide src/learn/routes/anganwadi-service-access-nutrition-grievance-guide.js
npm run build
```
