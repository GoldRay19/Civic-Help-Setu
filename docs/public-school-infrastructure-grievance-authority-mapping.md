# Public School Infrastructure Grievance & Authority Mapping Engine (`#7496`)

## Route & Conflict-Free Integration
- **Auto-discovered route:** `/learn/public-school-infrastructure-grievance-authority-mapping`
  - Registry file: [`src/learn/routes/public-school-infrastructure-grievance-authority-mapping.js`](../src/learn/routes/public-school-infrastructure-grievance-authority-mapping.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` without editing shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `package.json`, or `firebase/firestore.rules`).
- **Feature directory:** [`src/features/publicSchoolInfraGrievanceEngine/`](../src/features/publicSchoolInfraGrievanceEngine/)
  - `catalog.js` — Read-only frozen configuration: 5 workflow stages, 7 infrastructure issue categories, 6 school management types, 4 severity levels, 5 escalation tiers, 25 official/reference `.gov.in`/`.nic.in` sources (including intentional `[OUTDATED]`, `[CONFLICT]`, `[INCOMPLETE]`, `[OUT-OF-SCOPE]`, and `[UNAVAILABLE]` demo entries), 7 jurisdiction profiles (Delhi, Maharashtra, Tamil Nadu, Uttar Pradesh, Karnataka, Himachal Pradesh, and unlisted State/UT fallback), glossary, correction issue types, and illustrative unverified community examples.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; redacts student/parent/staff names, roll/admission/PEN/APAAR IDs, Aadhaar, PAN, phone, email, IFSC, UPI, OTP/PIN, DOB, and docket numbers; masks user-entered reference codes to last 4 characters; validates official URLs strictly as HTTPS `.gov.in` / `.nic.in`; rejects media/photo/GPS payload keys.
  - `schema.js` — Strict validators for ISO calendar dates, official source records, grievance drafts, unverified community reports (blocking `isOfficial: true` and requiring explicit unverified acknowledgement), and unsent correction notes.
  - `engine.js` — Pure, deterministic freshness evaluator (`evaluateSourceStatus`, `evaluateAllSources`), source filtering (`filterSources`), jurisdiction × school-type × issue-category authority mapper (`resolveAuthorityMapping`), missing-data reporter, and redacted `.txt`/`.json` export builder (`buildRedactedExportPacket`).
  - `storage.js` — Opt-in consent-gated `localStorage` persistence (`chs_public_school_infra_grievance_v1`) with pre-save redaction, one-click purge/consent withdrawal, and SSR/memory fallback.
  - `EnginePanels.jsx` — Accessible UI panels (`StatusBadge`, `RoutingWarningsPanel`, `AuthorityTiersPanel`, `MissingDataPanel`, `EvidenceChecklistPanel`, `ActionPacketPanel`, `SourcesExplorerPanel`, `CommunityReportsPanel`, `PrivacyGlossaryNotesPanel`).
  - `PublicSchoolInfraGrievanceEngine.jsx` — Main responsive page reusing `StandardPageHeader` and `AsyncStatePanel` (`ErrorState`, `EmptyState`), keyboard-operable `role="tablist"` tabs, `aria-live="polite"` announcements, language toggle, and opt-in persistence.
  - `workspace.css` — Mobile-first responsive CSS (`psig-` prefix), non-color-only text badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Core Safeguards & Assumptions
1. **Independent platform:** Civic Help Setu is NOT affiliated with the Ministry of Education, any State Education Department, PWD, municipal body, NCPCR, or SCPCR. It does not file grievances or guarantee resolution timelines.
2. **Official vs. unverified community separation:** `OFFICIAL_SOURCES` and authority resolution outputs are frozen and never accept, merge, or re-rank from community reports. Unverified citizen notes live in a separate array, schema, and UI tab marked `[UNVERIFIED]`.
3. **No invented local facts:** Missing state URLs fall back to `https://www.india.gov.in/official-website-states-and-union-territories` (`[INCOMPLETE]`). Unconfirmed publication dates are `null`. Disposal SLAs are labeled as unconfirmed rather than fabricated.
4. **Split-authority conflicts surfaced honestly:** In jurisdictions with overlapping building/water/power agencies (e.g. Delhi DoE vs PWD vs MCD vs DJB; Tamil Nadu PWD vs local body), the engine raises a `[CONFLICT]` banner with a tie-breaker verification step.
5. **No live feed claim:** `SRC-UDISE-LIVE-DEMO` explicitly demonstrates `[UNAVAILABLE]` status because no live repair tender or inspection API is connected.
6. **Child-safety & data minimization:** Zero fields request student names, photos, videos, GPS coordinates, or ID numbers. Free-text summaries are auto-redacted prior to export or opt-in persistence.

## Updating Official Sources & Rules
1. Update `OFFICIAL_SOURCES` / `JURISDICTION_PROFILES` in `catalog.js` only after verifying an active HTTPS `.gov.in` or `.nic.in` source.
2. Set `lastVerifiedAt` to the exact ISO verification date (`YYYY-MM-DD`), leave `publicationDate: null` if unconfirmed, and bump `ruleVersion`.
3. `evaluateSourceStatus(source, asOfDate)` automatically flags expired sources as `[OUTDATED]` based on `ENGINE_CONFIG.freshnessWindowDays` and future-dated records as `[CONFLICT]`.
   - `SRC-INDIACODE-012` (`lastVerifiedAt: 2026-04-10`) intentionally demonstrates automatic `[OUTDATED]` detection relative to `2026-12-29`.

## Automated Verification Commands
```bash
npx vitest run src/features/publicSchoolInfraGrievanceEngine src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicSchoolInfraGrievanceEngine src/learn/routes/public-school-infrastructure-grievance-authority-mapping.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicSchoolInfraGrievanceEngine src/learn/routes/public-school-infrastructure-grievance-authority-mapping.js
npm run build
```

## Manual Verification Checklist
1. Visit `/learn` and confirm **Public School Infrastructure Grievance & Authority Mapping Engine** appears on the index and opens `/learn/public-school-infrastructure-grievance-authority-mapping`.
2. Switch **State / UT** to **Delhi (GNCTD)** and **School Management Type** to **State Government School (Urban / Municipal Corporation)** → verify `[CONFLICT]` split-agency warning and tie-breaker step appear.
3. Switch **School Management Type** to **Central School (KV/NVS)** → verify routing switches to KVS/NVS, CPGRAMS, and Central RTI Online.
4. Switch **School Management Type** to **Private Unaided School** → verify `[OUT-OF-SCOPE]` public repair grant warning appears.
5. Switch **State / UT** to **Other State / Union Territory (Not Listed)** → verify `[INCOMPLETE]` fallback points to `india.gov.in` with no invented state URL.
6. Set **Risk / Severity Level** to **Immediate physical danger** → verify `[EMERGENCY]` banner (`112 / 108 / 1098`) renders above authority details.
7. Enter a future **Date Last Observed** → verify inline validation error and `role="alert"` summary appear.
8. Enter a phone number, email, student name cue, and docket code in the form → confirm the **Redacted Action Packet** strips/masks them.
9. Open **Official Sources & Freshness** → confirm `SRC-INDIACODE-012` displays `[OUTDATED]`, `SRC-DELHI-SPLIT-014` displays `[CONFLICT]`, and `SRC-UDISE-LIVE-DEMO` displays `[UNAVAILABLE]`. Filter to a non-matching term and test **Reset Source Filters**.
10. Open **Unverified Community Reports** → confirm the permanent separation warning banner, try submitting without checking the acknowledgement box (blocked), then submit a valid note and confirm official source counts remain unchanged.
11. Toggle **Language** to Hindi (`hi`) and navigate tabs using keyboard Arrow Left/Right/Home/End keys.
12. Test **Opt-in Local Persistence** checkbox and **Withdraw Consent & Wipe Local Data** button on the Privacy tab; verify `localStorage` clears completely.
