# Municipal Streetlight Outage and Electrical Hazard Escalation System (`#7332`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/municipal-streetlight-outage-hazard-escalation`
  - Registry file: [`src/learn/routes/municipal-streetlight-outage-hazard-escalation.js`](../src/learn/routes/municipal-streetlight-outage-hazard-escalation.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. Zero shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, `src/components/RouteMetadata.jsx`, `src/locales/*.json`) and zero existing streetlight modules were modified, keeping this PR completely conflict-free.
- **Feature directory:** [`src/features/streetlightHazardEscalation/`](../src/features/streetlightHazardEscalation/)
  - `catalog.js` — Verified HTTPS `.gov.in` / `.nic.in` official sources (grounded in URLs already verified inside this repository), jurisdiction profiles (All-India/Central, Chennai GCC, Mumbai BMC/MCGM, Delhi MCD, Bengaluru BBMP, Kolkata KMC, Uttar Pradesh `[CONFLICT]`, Other State/UT `[INCOMPLETE]`), issue categories (single pole, dark street, repeated outage, exposed wiring, hazardous pole, waterlogged pole shock risk), road/asset ownership tiers (ULB, DISCOM feeder, State Highway/PWD, NHAI National Highway, Cantonment/Railway/Private, Unknown), `illustrative_demo` duplicate-grouping records and edge-case freshness records (`[OUTDATED]`, `[CONFLICT]`, `[UNAVAILABLE]`), adaptive evidence checklist, local non-live tracking statuses, escalation ladder, correction types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys (`photo`, `video`, `file`, `exif`, `gpsTrack`, `base64`, etc.) and detects/redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN, bank/IFSC/UPI/card, GPS coordinates, and labeled personal/home/complaint references.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` / `kmcgov.in` URLs, source records, public asset references (allowing painted pole/feeder stencil codes while rejecting sensitive identifiers), local report drafts, and correction reports.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, jurisdiction/ownership/hazard/repeat-outage routing, client-side duplicate grouping (exact normalized asset ref + same-ward/same-family corridor token matching), adaptive evidence checklists, non-binding follow-up milestones, local status tracker creation & summary, source filtering & health summary, redacted `.txt`/`.json` exports, and local unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` storage (`chs_streetlight_hazard_escalation_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, full purge on consent withdrawal, and in-memory fallback.
  - `EscalationPanels.jsx` — Accessible modular UI panels (`StatusBadge`, `HazardSafetyBanner`, `ProvenanceBox`, `AssetAndDuplicatePanel`, `EvidenceChecklistPanel`, `StatusTrackerPanel`, `EscalationLadderPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `StreetlightHazardEscalation.jsx` — Main responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS (`sh-` prefix), non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` styling.

## Key Assumptions & Transparency Guarantees
1. **No Live Agency Integration:** Civic Help Setu has no live municipal pole inventory, technician ETA feed, complaint dispatch API, or live ticket status sync. Every tracking entry is explicitly marked `[LOCAL_DRAFT]` and `NO LIVE STATUS`.
2. **No Invented SLAs, Fees, or Circular Dates:** Where exact fault-class SLA hours, filing fees, or PDF/circular publication dates were not independently verified, they are explicitly disclosed as unverified or marked `[INCOMPLETE]`.
3. **Illustrative Demo Data Separation:** Synthetic records used to demonstrate duplicate grouping (`DEMO-POLE-12-04`, etc.) and freshness edge cases (`[OUTDATED]`, `[CONFLICT]`, `[UNAVAILABLE]`) carry `dataKind: 'illustrative_demo'` and `[DEMO]` badges so they are never confused with official records or active hazards.
4. **Life-Safety Triage First:** Exposed wiring, leaning/fallen poles, and waterlogged poles immediately surface `[URGENT_SAFETY]` guidance instructing residents to stay clear and contact `112` / local power fault helpline (commonly `1912`, confirm locally) directly. Civic Help Setu never claims to dispatch crews.
5. **Jurisdiction Non-Substitution:** When a city/state is unmapped (`other_state_ut`, `[INCOMPLETE]`) or conflicting (`up_state`, `[CONFLICT]`), the tool never silently substitutes another city's portal or SLA.

## Update & Source Maintenance Process
1. **Schema Gate:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` (`id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, `dataKind`).
2. **180-Day Freshness Rule:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`.
3. **Adding or Updating a Jurisdiction:**
   - Verify the live HTTPS `.gov.in` / `.nic.in` portal URL and any official helpline, fee, or SLA circular.
   - Update `OFFICIAL_SOURCES` and `JURISDICTION_PROFILES` in `catalog.js` with `lastVerifiedAt` set to the verification date (`YYYY-MM-DD`).
   - Do not copy another municipality's SLA or assume a circular applies state-wide without citing the state notification.
   - Re-run all tests, lint, security lint, and build checks below.
4. **Correction Workflow:** Residents or contributors can use tab **7. Report Correction** to generate a local, unsent, privacy-checked JSON draft and submit verified updates via a GitHub issue or pull request.

## Privacy Safeguards & Scope Limits
- **No file/photo/EXIF uploads** accepted anywhere in this workflow.
- **Data minimization:** Asset reference validation allows public stencil codes (`W12-P04`, `FEEDER-F7`) while blocking phone numbers, Aadhaar, emails, and sensitive identifiers.
- **Consent-gated storage:** Zero `localStorage` writes until explicit opt-in; one-click withdrawal purges saved state.
- **Independent platform:** Not affiliated with any government agency; never guarantees repair outcomes.

## Official Sources Reviewed (Reused from Verified Repository Catalog)
- `https://mohua.gov.in/` — Ministry of Housing and Urban Affairs (MoHUA)
- `https://powermin.gov.in/` — Ministry of Power
- `https://cercind.gov.in/` — Central Electricity Regulatory Commission (CERC)
- `https://www.indiacode.nic.in/` — India Code (Electricity Act, 2003 & RTI Act, 2005)
- `https://nhai.gov.in/` — National Highways Authority of India (NHAI)
- `https://morth.nic.in/` — Ministry of Road Transport and Highways (MoRTH)
- `https://pgportal.gov.in/` — CPGRAMS (DARPG)
- `https://rtionline.gov.in/` — RTI Online (DoPT)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory
- `https://www.chennaicorporation.gov.in/gcc/complaints/` — Greater Chennai Corporation Complaints Directory
- `https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do` — GCC PGRS Register Complaint
- `https://erp.chennaicorporation.gov.in/pgr/` — GCC PGRS Status Portal
- `https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6` — BMC/MCGM Mumbai Citizen Grievance Portal
- `https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=159` — BMC/MCGM Sankalan FAQ
- `https://mcdonline.nic.in/` — Municipal Corporation of Delhi (MCD)
- `https://bbmp.gov.in/` — Bruhat Bengaluru Mahanagara Palike (BBMP)
- `https://www.kmcgov.in` — Kolkata Municipal Corporation (KMC)
- `https://jansunwai.up.nic.in/` — UP Jansunwai State Grievance Portal

## Verification Commands
```bash
npx vitest run src/features/streetlightHazardEscalation src/learn/LearnRoutes.test.jsx
npx eslint src/features/streetlightHazardEscalation src/learn/routes/municipal-streetlight-outage-hazard-escalation.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/streetlightHazardEscalation src/learn/routes/municipal-streetlight-outage-hazard-escalation.js
npm run build
```
