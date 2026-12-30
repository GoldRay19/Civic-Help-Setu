# Land Record Mutation, Inheritance and Appeal Workflow Navigator (`#6893`)

## Scope & Non-Goals

This standalone module implements Issue **#6893** as an **information and navigation aid only**:

- **Route:** `/learn/land-mutation-inheritance-appeal-guide-6893`
- **Auto-discovered route entry:** [`src/learn/routes/land-mutation-inheritance-appeal-guide-6893.js`](../src/learn/routes/land-mutation-inheritance-appeal-guide-6893.js)

It is **not** a government portal, filing system, legal determination, title guarantee, emergency dispatch service, or guarantee of eligibility or outcome. Land revenue mutation entries (`Ferfar`, `Dakhil-Kharij`, `Namantaran`, `Patta`, `Pokkuvaravu`, `Intkal`, `Khatian`) are fiscal records and do not by themselves establish conclusive legal title.

> **Relationship to prior land-record modules:** This repository already includes merged modules for overlapping issues (`#6873` at `/learn/land-record-mutation-inheritance-appeal-workflow-navigator`, `#7275` at `/learn/land-records-mutation-revenue-appeal-workflow`, and `#6853` under `src/data/international-support/`). In line with `src/learn/LearnRoutes.jsx` auto-discovery and minimal-diff scoping, `#6893` lives in its own isolated route, feature directory, CSS namespace (`.lmia-*`), and storage key (`chs_lmia_6893_v1`) without modifying `src/App.jsx` or any prior feature.

## Files Added

- `src/learn/routes/land-mutation-inheritance-appeal-guide-6893.js`
- `src/features/landMutationInheritanceAppealGuide/schema.js`
- `src/features/landMutationInheritanceAppealGuide/privacy.js`
- `src/features/landMutationInheritanceAppealGuide/catalog.js`
- `src/features/landMutationInheritanceAppealGuide/workflows.js`
- `src/features/landMutationInheritanceAppealGuide/engine.js`
- `src/features/landMutationInheritanceAppealGuide/storage.js`
- `src/features/landMutationInheritanceAppealGuide/translations.js`
- `src/features/landMutationInheritanceAppealGuide/guide.css`
- `src/features/landMutationInheritanceAppealGuide/GuidePanels.jsx`
- `src/features/landMutationInheritanceAppealGuide/LandMutationInheritanceAppealGuide.jsx`
- `src/features/landMutationInheritanceAppealGuide/core.test.js`
- `src/features/landMutationInheritanceAppealGuide/LandMutationInheritanceAppealGuide.test.jsx`
- `src/features/landMutationInheritanceAppealGuide/LandMutationInheritanceAppealGuide.ssr.test.jsx`
- `docs/issue-6893-land-mutation-inheritance-appeal-guide.md`

## Data Flow & Privacy Safeguards

1. **Client-side only (zero backend transmission):** All routing, freshness calculations, document tailoring, checklist exports, and correction-draft formatting execute inside the browser. Nothing entered by the resident is sent to Civic Help Setu servers or third-party APIs.
2. **Consent-gated persistence (`chs_lmia_6893_v1`):**
   - `consentToStoreLocally` defaults to `false`; state remains strictly in page memory and clears on reload.
   - `localStorage` is written **only** after the user explicitly checks the opt-in control in **Privacy & Local Notes**.
   - Opting out or clicking **Clear all local data** immediately deletes `chs_lmia_6893_v1`.
   - Corrupted JSON, schema-version mismatches (`SCHEMA_VERSION !== '1.0.0'`), SSR environments, `SecurityError`, and `QuotaExceededError` recover gracefully to an empty in-memory session with a visible status notice.
3. **Automatic minimization & redaction (`privacy.js`):**
   - Real-time warnings and pre-save/pre-export redaction cover OTP/PIN/passwords, emails, UPI IDs, PAN, IFSC codes, 12-digit Aadhaar-like numbers, phone numbers, bank account numbers, 11–18 digit numeric IDs, and ASCII control characters.
   - Case/receipt references are masked to the last 4 alphanumeric characters (`****9876`).
   - Dates (`YYYY-MM-DD`) and short survey/khasra identifiers (e.g., `142/3`) are preserved.
4. **Public-view isolation & export safety:**
   - Every private note enforces `isPublicView: false`, `officiallyConfirmed: false`, and `submittedToGovernment: false`.
   - Every correction-report draft enforces `isPublicView: false`, `submittedToServer: false`, and `officiallyVerified: false`.
   - `projectPublicSource()` structurally drops any record marked private, citizen-submitted, or carrying a non-allowlisted URL before display, JSON export, or CSV export.
   - CSV cells pass through `escapeCsvCell()` to neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR, or leading whitespace) per CWE-1236.
5. **Official-URL allowlist:** Every clickable external link is checked to be credential-free HTTPS on an exact allowlisted `.gov.in` or `.nic.in` hostname (`ALLOWED_OFFICIAL_HOSTS`) and renders with `rel="noopener noreferrer"`.

## Jurisdiction Coverage & Freshness Governance

- **Multi-tier coverage:** Central (`DoLR`, `DILRMP`, `India Code`, `eCourts`, `Supreme Court of India`, `NALSA`, `IGOD`, and `CPGRAMS` scope boundary), State/UT Revenue Departments, District/Sub-Division appellate offices (`SDO`, `SDM`, `DCLR`, `AC`, `RDO`, `Sub-Collector`, `Collector`), and Local-Body/Village field offices (`Talathi`, `Lekhpal`, `Patwari`, `Halka Karamchari`, `VAO`, `RI`, `Village Officer`, `e-Swathu`, municipal tax/Khata desks).
- **15 State/UT profiles + `OTHER` fallback:** `MH`, `UP`, `BR`, `KA`, `TN`, `WB`, `GJ`, `RJ`, `KL`, `MP`, `TS`, `AP`, `PB`, `OD`, `DL`, plus `OTHER` (explicitly refuses to substitute another State's rules and links to `IGOD` and `DILRMP`).
- **Transparent edge-case statuses:**
  - `conflicting`: Dual/transitioning portals (`RJ`, `KL`, `MP`, `TS`).
  - `outdated`: Aging entries exceeding threshold (`MH` Mahabhumi hub `2026-10-15`, `KL` legacy `e-Rekha` `2026-09-10`).
  - `partial`: `DL` rural revenue villages vs urbanised villages / DDA / MCD / NDMC.
  - `unavailable`: District cause lists / camp notices / local challan fees and municipal/panchayat tax bylaws (intentionally not fabricated).
  - `out_of_scope`: `CPGRAMS` (`pgportal.gov.in`) does not stay or replace statutory State revenue appeals.
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS`):**
  - `district_notice`: aging > 14 days, outdated > 30 days
  - `ror_mutation_portal`, `appeal_court_portal`, `local_body_portal`: aging > 30 days, outdated > 60 days
  - `grievance_portal`: aging > 45 days, outdated > 90 days
  - `legal_aid_portal`, `directory_portal`: aging > 60 days, outdated > 120 days
  - `statutory_framework`: aging > 120 days, outdated > 180 days
- **Honest verification provenance:** `publicationDate` remains `null` wherever an exact primary gazette/circular PDF date is not pinned. `verificationProvenance` distinguishes `web-search-verified-domain` (`AP`, `PB`, `OD`), `repo-vetted-reference`, `repo-vetted-reference-aging`, and `explicit-gap-no-fabrication`.

## Source Maintenance Procedure

1. Open and confirm active HTTPS redirects on the official `.gov.in` / `.nic.in` portal before editing `catalog.js`.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, `verificationProvenance`, and `publicationDate` (only if confirmed from a primary gazette/circular PDF).
3. Document transitions, contradictory circulars, or phased rollouts in `conflictOrGapNote` and set `verificationStatus` honestly.
4. Add new official hosts to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying direct government ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if the localStorage payload structure changes), then run the verification suite below.

## Reporting Incorrect Information

1. Open **Sources & Freshness** and click **Report issue** on any record (or open **Report Correction** directly).
2. Select the source and issue category (`outdated_information`, `incorrect_requirement`, `broken_link`, `missing_information`, `conflicting_portal`, or `other`).
3. Enter a brief, non-personal description and optional allowlisted HTTPS `.gov.in`/`.nic.in` link.
4. Sensitive items are automatically flagged and redacted. Copy the sanitized Markdown draft and submit it using [`.github/ISSUE_TEMPLATE/incorrect_information.md`](../.github/ISSUE_TEMPLATE/incorrect_information.md).

## Verification Commands

```bash
npx vitest run src/features/landMutationInheritanceAppealGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/landMutationInheritanceAppealGuide src/learn/routes/land-mutation-inheritance-appeal-guide-6893.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/landMutationInheritanceAppealGuide src/learn/routes/land-mutation-inheritance-appeal-guide-6893.js
npm run build
```
