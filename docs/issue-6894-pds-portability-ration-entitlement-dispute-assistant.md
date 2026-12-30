# Public Distribution System Portability and Ration Entitlement Dispute Assistant (`#6894`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/pds-portability-ration-entitlement-guide`
  - Registry file: [`src/learn/routes/pds-portability-ration-entitlement-guide.js`](../src/learn/routes/pds-portability-ration-entitlement-guide.js)
  - Discovered automatically by [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx), so shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`) remain completely untouched.
- **Feature directory:** [`src/features/pdsPortabilityDisputeGuide/`](../src/features/pdsPortabilityDisputeGuide/)
  - `schema.js` — Schema constants and strict runtime validators for ISO dates, source records, workflow configuration, local follow-up entries, and correction drafts.
  - `privacy.js` — Reuses [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js) and [`src/utils/safeContent.js`](../src/utils/safeContent.js), adds digit-guarded PDS-specific redaction (OTPs, ration card numbers, transaction/grievance IDs, long numeric identifiers, IFSC, UPI, bank account phrases, house/flat numbers, and labelled personal names), HTTPS-only query-stripped URL validation, and CSV formula-injection neutralization.
  - `catalog.js` — Versioned, grounded reference catalog (`ruleVersion: '2026.12.1'`) covering Central/National, State/UT (10 state profiles + explicit generic fallback), District, and Local Body (urban ULB vs rural Gram Panchayat) variations, 8 dispute scenarios, document checklists, 8 official process stages, escalation ladder, and transparent edge-case records.
  - `engine.js` — Pure logic for freshness evaluation (`verified`, `stale`, `conflicting`, `incomplete`, `unavailable`, `superseded`), 4-tier jurisdiction resolution, document plan generation, redacted grievance preparation drafts, sanitized CSV/JSON exports, and sanitized correction report previews.
  - `storage.js` — Opt-in consent-gated `localStorage` persistence (`chs_pds_portability_dispute_guide_v1`) with default `consentToLocalSave: false`, pre-save redaction, final sensitive-data scan, corrupt-JSON recovery, memory fallback, and one-click clear/withdrawal.
  - `translations.js` — Bilingual UI copy (`en`, `hi`) and 12-term PDS glossary; official source wording stays in English with an explicit notice so procedural wording is never altered by unreviewed translation.
  - `WorkspacePanels.jsx` — Modular accessible panels for 4-tier jurisdiction routing, point-of-use `SourceMetadataCard`, document preparation, official process stages & redacted local log, escalation ladder & draft builder, searchable/filterable source directory, gap/correction report preview, and glossary.
  - `PdsPortabilityDisputeAssistant.jsx` — Responsive, keyboard-accessible page reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with skip link, `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, `forced-colors`, low-bandwidth mode, and `@media print`.

## Data Flow

```mermaid
flowchart LR
  User["Resident input (no personal IDs required)"] --> Validate["schema.js validators"]
  Validate --> Privacy["privacy.js redaction & HTTPS URL checks"]
  Catalog["catalog.js (static versioned official refs & edge cases)"] --> Engine["engine.js (pure routing & freshness check)"]
  Validate --> Engine
  Engine --> UI["PdsPortabilityDisputeAssistant + WorkspacePanels"]
  Privacy --> Draft["Local redacted draft / CSV / JSON / print preview"]
  Privacy --> Correction["Sanitized correction markdown preview (not posted)"]
  Privacy --> Storage["storage.js (opt-in localStorage only when consent=true)"]
  UI --> NoServer["No government submission / no public upload / no live API"]
```

- **Zero backend transmission:** All validation, routing, freshness evaluation, redaction, and draft generation execute locally in the browser.
- **No public posting:** Drafts, follow-up logs, and correction reports remain private previews inside the user's browser; Civic Help Setu never submits anything to any government portal or public issue tracker automatically.
- **Consent-gated device storage:** `consentToLocalSave` defaults to `false`. Enabling it writes only redacted non-sensitive fields under `chs_pds_portability_dispute_guide_v1`. Disabling it or clicking **Clear saved data** removes stored data immediately.

## Source Maintenance & Freshness Policy
Every source record in `catalog.js` declares:
- `issuingAuthority`
- `sourceUrl` (HTTPS only, query/fragment stripped before display; `null` when unavailable)
- `lastVerifiedDate` (`YYYY-MM-DD`, or `null` when unverified)
- `applicableGeography`
- `ruleVersion`
- `freshnessWindowDays` (`30` days for operational IM-PDS/Annavitran portals, `60` days for grievance/helpline directories & CPGRAMS, `90–120` days for district/local/state portals, `180` days for statutory framework portals)
- `dataKind` (`official_reference` or `illustrative_edge_case`)
- `dataStatus` (`verified`, `stale`, `conflicting`, `incomplete`, `unavailable`, or `superseded`)

### Maintenance Workflow
1. Re-verify URLs, state circulars, and portal scopes within each record's `freshnessWindowDays`.
2. Update `lastVerifiedDate`, `dataStatus`, `ruleVersion`, and `GUIDE_META.lastReviewedDate` / `GUIDE_META.ruleVersion` only after inspecting the live official portal or circular PDF.
3. Never delete caveats silently or invent gazette dates, SLAs, fees, or local officer contacts:
   - Use `stale` when `ageDays > freshnessWindowDays` (note: `src-up-fcs` is intentionally dated `2026-03-10` as a visible stale-source example pending re-verification).
   - Use `conflicting` when central/state/operator guidance diverges (e.g., `src-nfsa-helpline-dir` noting `1967` / `14445` / state toll-free variance).
   - Use `incomplete` when notice URL or version metadata is partial (e.g., local body / vigilance committee noticeboards).
   - Use `unavailable` when individual contacts are intentionally unindexed (`src-district-dgro-unverified`).
   - Use `superseded` with `supersededById` when a prior notice pattern has been replaced (`src-superseded-ekyc-notice`).
4. Run the verification commands below after every catalog edit.

## Correction Reporting
Users and contributors can report outdated links, conflicting rules, missing state/UT profiles, wrong authority mappings, or accessibility gaps using **Tab 6 (`6. Report Gap / Correction`)**:
1. Choose the issue type, affected source record, geography, observed date, optional official `https://` URL, and a concise non-sensitive description (minimum 15 characters).
2. Click **Generate sanitized correction preview**.
3. `buildSanitizedCorrectionDraft()` strips query strings/fragments, rejects non-HTTPS URLs, and automatically redacts personal data, ration card numbers, OTPs, complaint references, phone numbers, emails, PAN, IFSC, UPI, bank details, and house numbers.
4. Review the preview manually to confirm zero private information remains before copying it into a maintainer issue or PR.

## Scope & Honest Limitations
- **Information and navigation aid only:** Not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.
- **No live card/transaction checks:** Does not query IM-PDS, Annavitran, ePoS, or state databases.
- **Unverified specifics left blank/flagged:** Exact gazette `publicationDate` / `effectiveDate` values, complaint fees, citizen-charter SLAs, and individual district DGRO names/phones are not fabricated.
- **Verified HTTPS official URLs included:** `nfsa.gov.in`, `dfpd.gov.in`, `impds.nic.in`, `annavitran.nic.in`, `nfsa.gov.in/portal/online_grievance_portal.aspx`, `nfsa.gov.in/portal/toll_free_no.aspx`, `pgportal.gov.in`, `mahafood.gov.in`, `fcs.up.gov.in` (flagged stale), `www.tnpds.gov.in`, `ahara.karnataka.gov.in`, `epds.bihar.gov.in`, `food.rajasthan.gov.in`, `food.wb.gov.in`, `fcsca.gujarat.gov.in`, `foododisha.in`, `food.odisha.gov.in/en/about-us/district-grievance-redressal-officers`, and `epds.telangana.gov.in`.

## Verification Commands
```bash
npx vitest run src/features/pdsPortabilityDisputeGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/pdsPortabilityDisputeGuide src/learn/routes/pds-portability-ration-entitlement-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pdsPortabilityDisputeGuide src/learn/routes/pds-portability-ration-entitlement-guide.js
npm run build
```
