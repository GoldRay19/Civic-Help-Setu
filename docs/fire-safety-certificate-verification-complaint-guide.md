# Fire Safety Certificate Verification and Building Inspection Complaint Guide (`#6960`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/fire-safety-certificate-verification-complaint-guide`
  - Registry file: [`src/learn/routes/fire-safety-certificate-verification-complaint-guide.js`](../src/learn/routes/fire-safety-certificate-verification-complaint-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`. Leaves shared files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, `src/locales/*.json`, `src/data/fireSafetyComplianceData.js`, `src/features/fireNocTransparencyExplorer/*`) completely untouched for zero merge conflicts.
- **Feature directory:** [`src/features/fireSafetyCertificateComplaintGuide/`](../src/features/fireSafetyCertificateComplaintGuide/)
  - `catalog.js` — Central, state, district, and local-body jurisdiction definitions; clean HTTPS `.gov.in` / `.nic.in` official sources; explicit `incomplete`, `conflicting`, `unavailable`, and `outdated` entries (illustrative examples clearly tagged `dataKind: 'illustrative_demo'`); decision-point options; document preparation checklist; 5-stage process; status explanations; 4-level escalation ladder; correction issue types; plain-language glossary.
  - `translations.js` — Plain-language UI strings (`en`, `hi`).
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `sanitizePlainText` and `safeHttpUrl` (`src/utils/safeContent.js`). Adds detectors/redactors for fire NOC/certificate serials, grievance ticket IDs, private flat/unit numbers, OTPs, and bank/IFSC/UPI/card details. Blocks disallowed upload keys.
  - `schema.js` — Strict validators for ISO calendar dates (`YYYY-MM-DD`), clean HTTPS `.gov.in` / `.nic.in` URLs (rejecting HTTP, credentials, query tokens, fragments, and third-party domains), source provenance records, and correction report drafts.
  - `engine.js` — Pure domain logic for freshness checks (`>180` days), four-tier authority routing, uncertainty advisories, tailored document checklists, annotated process stages, escalation ladder, source filtering & health summaries, observation validation, redacted `.txt`/`.json` summary exports, and local unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_fire_safety_verification_complaint_guide_v1`): zero writes before explicit opt-in, automatic pre-save redaction, disallowed-key stripping, one-click purge on withdrawal, and in-memory fallback.
  - `GuidePanels.jsx` — Modular accessible UI panels (`SafeOfficialLink`, `ProvenanceCard`, `AuthorityPanel`, `DocumentPrepPanel`, `StagesStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `FireSafetyVerificationComplaintGuide.jsx` — Responsive, accessible guided workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), keyboard-accessible ARIA tabs, skip link, live region announcements, offline/online banner, state-preview selector, emergency (`101`/`112`) and scope banners, and consent-gated privacy controls.
  - `workspace.css` — Mobile-first responsive styles with non-color-only status badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Data Flow
1. **Static Reference Load:** All jurisdiction rules, official source metadata, checklists, process stages, status explanations, and escalation steps load from `catalog.js` with zero backend/API requests.
2. **Client-Side Decision Routing:** Users choose State/UT or special jurisdiction, goal, role, building category, and observed portal state. `resolveAuthorityPathway()` resolves the competent tier (`central`, `state`, `district`, `local_body`), four-tier comparison, jurisdiction-boundary notices, uncertainty advisories, and point-of-use provenance metadata (`authority`, `sourceUrl`, `lastVerifiedAt`, `geography`, `ruleVersion`, freshness badge).
3. **Document Preparation & Notes (Consent-Gated Local Only):** Checklist progress and optional observation notes stay strictly in memory unless the user opts in via the consent checkbox. Before saving locally or exporting (`.txt`/`.json`), `stripUploadsAndRedactDraft()` removes disallowed upload keys and redacts sensitive identifiers.
4. **Offline & Error Handling:** Listens to browser `online`/`offline` events and displays an accessible offline banner while keeping local guidance usable. Supports `ready`, `loading`, `empty`, and `error` preview states via `AsyncStatePanel`.
5. **No Server Transmission:** Zero personal or complaint data is transmitted from this page. External links open official `.gov.in` / `.nic.in` portals directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata per Source Record:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()`:
   - `authority` — Issuing government or statutory body
   - `sourceUrl` — Clean HTTPS `.gov.in` / `.nic.in` URL (no HTTP, no query tokens, no embedded credentials)
   - `lastVerifiedAt` — Valid `YYYY-MM-DD` calendar date
   - `geography` — Exact scope (All India, State/UT, District, or Local Body)
   - `ruleVersion` — Version identifier tied to the review cycle
   - `freshnessState` — `verified`, `outdated`, `conflicting`, `incomplete`, or `unavailable`
   - `dataKind` — `official_reference` or `illustrative_demo`
2. **Freshness Threshold (`180` days):** `evaluateSourceFreshness()` automatically flags any entry older than **180 days** from the reference date as `[OUTDATED]`. State fire-service entries carrying earlier repository verification dates (`2026-01-10` to `2026-03-01`) are honestly surfaced as `[OUTDATED]` until re-verified live.
3. **Transparent Uncertainty Handling:**
   - Never guess local fees, deadlines, officer phone numbers, or unverified portals.
   - Mark missing portal linkage as `incomplete` (`[INCOMPLETE]`, e.g., Uttar Pradesh dedicated NOC-lookup link).
   - Mark overlapping custody as `conflicting` (`[CONFLICT]`, e.g., Cantonment Board vs. adjacent municipal fire brigade).
   - Mark uncatalogued/offline jurisdictions as `unavailable` (`[UNAVAILABLE]`).
   - Tag synthetic edge-case walkthroughs strictly as `dataKind: 'illustrative_demo'`.
4. **Refresh Procedure:** Confirm the live HTTPS portal URL, update `lastVerifiedAt` to the real review date, bump `ruleVersion`, set `freshnessState` accurately, and re-run `privacyAndSchema.test.js` and `engine.test.js`.

## Correction Reporting Workflow
1. Open the **Report Correction** tab.
2. Choose an issue category (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter geography, optional clean HTTPS `.gov.in`/`.nic.in` URL, and a factual summary (≥15 characters, no personal data).
3. `buildCorrectionReportDraft()` validates inputs, runs sensitive-data detection/redaction, and displays a **local, unsent JSON draft** (`LOCAL_UNSENT_DRAFT`).
4. Review the draft carefully and open a GitHub issue or pull request against `src/features/fireSafetyCertificateComplaintGuide/catalog.js` without personal identifiers.

## Privacy Guarantees & Scope Limits
- **No uploads accepted** anywhere in the guide.
- **Data minimization:** Warns users against entering names, flat/unit numbers, phone numbers, emails, Aadhaar/PAN, certificate serials, complaint ticket numbers, OTPs, passwords, bank/IFSC/UPI/card details, or GPS coordinates.
- **Consent-gated storage:** Zero `localStorage` writes prior to explicit opt-in; one-click withdrawal purges saved data.
- **Scope boundary:** Information and navigation aid only — NOT a government service, legal determination, emergency dispatch system, or guarantee of outcome. Dial **101** or **112** for active emergencies.

## Official Sources Referenced
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory
- `https://services.india.gov.in/` — National Government Services Portal
- `https://www.indiacode.nic.in/` — India Code (Legislative Dept.)
- `https://mohua.gov.in/` — Ministry of Housing and Urban Affairs
- `https://pgportal.gov.in/` — CPGRAMS (DARPG)
- `https://rtionline.gov.in/` — Central RTI Online Portal (DoPT)
- `https://cantt.gov.in/` — eChhawani / Cantonment Boards (DGDE, MoD)
- `https://dfs.delhigovt.nic.in/` — Delhi Fire Service (last repo verification `2026-03-01` → flagged `[OUTDATED]`)
- `https://mcdonline.nic.in/portal` — Municipal Corporation of Delhi
- `https://mahafireservice.gov.in/` — Directorate of Maharashtra Fire Services (last repo verification `2026-02-15` → flagged `[OUTDATED]`)
- `https://portal.mcgm.gov.in/` — BMC / MCGM Portal
- `https://ksfes.karnataka.gov.in/` — KSFES (last repo verification `2026-02-20` → flagged `[OUTDATED]`)
- `https://bbmp.gov.in/` — BBMP Portal
- `https://tnfrs.tn.gov.in/` — TNFRS (last repo verification `2026-01-10` → flagged `[OUTDATED]`)
- `https://fire.telangana.gov.in/` — TSDRFSD (last repo verification `2026-02-25` → flagged `[OUTDATED]`)
- `https://tsbpass.telangana.gov.in/` — TS-bPASS Single-Window Portal
- `https://jansunwai.up.nic.in/` — UP Jansunwai / IGRS

## Verification Commands
```bash
npx vitest run src/features/fireSafetyCertificateComplaintGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/fireSafetyCertificateComplaintGuide src/learn/routes/fire-safety-certificate-verification-complaint-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/fireSafetyCertificateComplaintGuide src/learn/routes/fire-safety-certificate-verification-complaint-guide.js
npm run build
```
