# Public Event Crowd Safety Permission and Complaint Guide (`#7325`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-event-crowd-safety-guide`
  - Registry file: [`src/learn/routes/public-event-crowd-safety-guide.js`](../src/learn/routes/public-event-crowd-safety-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` without modifying shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), keeping the PR conflict-free.
- **Feature directory:** [`src/features/publicEventCrowdSafetyGuide/`](../src/features/publicEventCrowdSafetyGuide/)
  - `catalog.js` — Curated, HTTPS `.gov.in`/`.nic.in` source catalog covering Central/NDMA/MHA/ERSS 112/CPCB/India Code/CPGRAMS/Accessible India/MoHUA/NALSA and State/UT variations (Maharashtra, Karnataka, Tamil Nadu, NCT of Delhi `[OUTDATED]`, Uttar Pradesh `[CONFLICT]`, Other State/UT `[INCOMPLETE]`), plus two labeled `illustrative_demo` edge-case fixtures (`[UNAVAILABLE]`, `[CONFLICT]`), 4 authority tiers, 4 pathways, venue types, concern triage options, adaptive checklists, safety readiness checks, process stages, status decoder, escalation ladder, correction issue types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, `stripUrlForSharing` (`src/utils/dataMinimization.js`) and `safeHttpUrl`, `sanitizePlainText` (`src/utils/safeContent.js`). Strips disallowed upload keys and redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, IFSC, UPI, card/account digits, coordinates, live FIR/NOC/permit/case references, and labeled names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), 24-hour times (`HH:MM`), HTTPS `.gov.in`/`.nic.in` URLs, catalog source records, event planning inputs, and correction report drafts.
  - `engine.js` — Pure deterministic workflow logic: 180-day freshness evaluation, jurisdiction/tier/venue/scale routing, Noise Pollution Rules 2000 time-window checks, crowd-risk tier prompts, adaptive document/evidence checklists, immediate emergency vs non-emergency concern triage, source filtering/health summaries, redacted `.txt`/`.json` exports, and local unsent correction draft generation.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_public_event_crowd_safety_guide_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, one-click consent withdrawal & purge, and in-memory fallback.
  - `GuidePanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `EmergencyBanner`, `SafetyAssessmentPanel`, `DocumentEvidencePanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `PublicEventCrowdSafetyGuide.jsx` — Responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` rules.

## Key Assumptions & Safeguards
1. **Independent Platform:** Civic Help Setu is an independent informational guide — not affiliated with any government agency, police force, fire department, or municipal corporation.
2. **No Invented Fees or Deadlines:** Fee schedules, advance-notice cut-offs, and approval SLAs differ across states, commissionerates, and municipalities. None are fabricated or hardcoded; every profile points users to the official portal to verify current circulars.
3. **No Live Integration Claims:** This workflow runs entirely client-side from static curated data. It never submits applications, files complaints, shows live permit status, or dispatches emergency services.
4. **Immediate Life-Safety Priority:** Active crush/stampede, fire/smoke, and structural collapse concerns immediately escalate to ERSS `112`, Police `100`, Fire `101`, and Ambulance `108` rather than online portals.
5. **Data Minimization:** Zero file uploads accepted. Free-text notes and correction drafts run through sensitive-data detection and automatic redaction before saving or exporting.

## Source Maintenance & Update Process
1. **Schema Requirements:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in`/`.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **180-Day Freshness Rule:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`.
3. **Handling Imperfect Data:**
   - Stale (>180 days) → `[OUTDATED]`
   - Conflicting Police/Commissionerate vs DM/Municipal rules → `[CONFLICT]`
   - Unprofiled State/UT → `[INCOMPLETE]`
   - Offline noticeboard or unreachable PDF → `[UNAVAILABLE]`
   - Edge-case examples → explicitly labeled `dataKind: 'illustrative_demo'`
4. **Verification Cycle:** When updating a source, verify the live HTTPS `.gov.in`/`.nic.in` URL and current circular, bump `ruleVersion`, update `lastVerifiedAt`, update `GUIDE_META.referenceDate` when conducting a scheduled review, and re-run all verification commands below.

## Official Sources Reviewed (`2026-12-29`)
- `https://ndma.gov.in/` — National Disaster Management Authority (NDMA)
- `https://112.gov.in/` — Emergency Response Support System (ERSS 112)
- `https://www.mha.gov.in/` — Ministry of Home Affairs (MHA)
- `https://www.indiacode.nic.in/` — India Code (Environment Protection Act 1986, Noise Pollution Rules 2000)
- `https://cpcb.nic.in/` — Central Pollution Control Board (Ambient Noise Standards)
- `https://legislative.gov.in/constitution-of-india/` — Constitution of India (Article 19(1)(b) & 19(3))
- `https://pgportal.gov.in/` — CPGRAMS Grievance Portal
- `https://accessibleindia.gov.in/` — Accessible India Campaign
- `https://mohua.gov.in/` — Ministry of Housing and Urban Affairs (MoHUA)
- `https://nalsa.gov.in/` — National Legal Services Authority (NALSA)
- `https://www.india.gov.in/official-website-states-and-union-territories` — NIC States & UTs Directory
- `https://mahafireservice.gov.in/`, `https://mumbaipolice.gov.in/`, `https://portal.mcgm.gov.in/`, `https://grievances.maharashtra.gov.in/` — Maharashtra
- `https://ksfes.karnataka.gov.in/`, `https://bangalurupolice.gov.in/`, `https://bbmp.gov.in/`, `https://sevasindhu.karnataka.gov.in/` — Karnataka
- `https://www.tnfrs.tn.gov.in/`, `https://chennaicorporation.gov.in/`, `https://tnedistrict.tn.gov.in/` — Tamil Nadu
- `https://dfs.delhigovt.nic.in/` (`[OUTDATED]`), `https://delhipolice.gov.in/` (`[OUTDATED]`), `https://mcdonline.nic.in/` — NCT of Delhi
- `https://fire.up.gov.in/` (`[CONFLICT]`), `https://edistrict.up.gov.in/` (`[CONFLICT]`) — Uttar Pradesh

## Verification Commands
```bash
npx vitest run src/features/publicEventCrowdSafetyGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicEventCrowdSafetyGuide src/learn/routes/public-event-crowd-safety-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicEventCrowdSafetyGuide src/learn/routes/public-event-crowd-safety-guide.js
npm run build
```
