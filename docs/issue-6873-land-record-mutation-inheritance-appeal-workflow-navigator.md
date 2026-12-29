# Land Record Mutation, Inheritance and Appeal Workflow Navigator (`#6873`)

## Scope & Non-Goals

This feature adds a standalone, jurisdiction-aware navigation workspace at:

- **Route:** `/learn/land-record-mutation-inheritance-appeal-workflow-navigator`
- **Auto-discovered route entry:** [`src/learn/routes/land-record-mutation-inheritance-appeal-workflow-navigator.js`](../src/learn/routes/land-record-mutation-inheritance-appeal-workflow-navigator.js)

It is strictly an **information and navigation aid** — it is **not** a government service, legal determination, title guarantee, emergency dispatch system, or guarantee of eligibility or outcome. Land revenue mutation entries (`Ferfar`, `Dakhil-Kharij`, `Namantaran`, `Patta`, `Pokkuvaravu`) are fiscal records and do not by themselves prove conclusive legal title.

Existing routes and files (such as `src/App.jsx`, `src/features/4285-land-record-mutation-audit-workspace/`, `src/pages/LandMutationCasePlannerPage.jsx`, and `src/data/international-support/issue-6853-land-record-mutation-appeal-navigator.js`) were left untouched.

## Files Added

- `src/learn/routes/land-record-mutation-inheritance-appeal-workflow-navigator.js`
- `src/features/landRecordMutationWorkflowNavigator/schema.js`
- `src/features/landRecordMutationWorkflowNavigator/catalog.js`
- `src/features/landRecordMutationWorkflowNavigator/privacy.js`
- `src/features/landRecordMutationWorkflowNavigator/engine.js`
- `src/features/landRecordMutationWorkflowNavigator/storage.js`
- `src/features/landRecordMutationWorkflowNavigator/translations.js`
- `src/features/landRecordMutationWorkflowNavigator/WorkspacePanels.jsx`
- `src/features/landRecordMutationWorkflowNavigator/LandRecordMutationWorkflowNavigator.jsx`
- `src/features/landRecordMutationWorkflowNavigator/workspace.css`
- `src/features/landRecordMutationWorkflowNavigator/engineAndPrivacy.test.js`
- `src/features/landRecordMutationWorkflowNavigator/LandRecordMutationWorkflowNavigator.test.jsx`
- `src/features/landRecordMutationWorkflowNavigator/LandRecordMutationWorkflowNavigator.ssr.test.jsx`
- `docs/issue-6873-land-record-mutation-inheritance-appeal-workflow-navigator.md`

## Data Flow & Privacy Safeguards

1. **Client-side only (zero server transmission):** All routing, freshness checks, checklist tracking, exports, and correction-draft formatting run in the browser. Nothing entered by the user is sent to Civic Help Setu servers or external APIs.
2. **Consent-gated browser storage (`chs_land_mutation_workflow_navigator_v1`):**
   - `consentToStoreLocally` defaults to `false`; selections, checklist ticks, private case notes, and correction drafts stay strictly in page memory and clear on reload.
   - `localStorage` is written **only** after the user explicitly opts in on **Tab 5: Privacy & Storage**.
   - Disabling opt-in or clicking **Clear all local data** immediately deletes the saved `localStorage` key.
   - Corrupted JSON, outdated `schemaVersion`, and storage quota errors recover gracefully to an empty in-memory session with a clear notice.
3. **Automatic data minimization & redaction (`privacy.js`):**
   - Real-time warnings and pre-save/pre-export redaction cover email addresses, UPI IDs, PAN, IFSC codes, OTP/PIN/passwords, 12-digit Aadhaar-like numbers, bank account numbers, 11–18 digit IDs, phone numbers, and ASCII control characters.
   - Official case/acknowledgement references are masked to the last 4 alphanumeric characters (`****1234`).
   - Public catalog CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, leading whitespace/tab/CR) per CWE-1236.
4. **Public-view isolation:**
   - Every private case note carries `isPublicView: false`, `officiallyConfirmed: false`, and `submittedToGovernment: false`.
   - Every incorrect-information report draft carries `isPublicView: false`, `submittedToServer: false`, and `officiallyVerified: false`.
   - `projectPublicSourceRecord()` structurally drops any record flagged as private or citizen-submitted so sensitive submissions can never enter public source views, CSV exports, or JSON exports.

## Jurisdiction Coverage & Source Maintenance

- **Multi-tier authority mapping:** Central (`DoLR`, `DILRMP`, `India Code`, `eCourts`, `NALSA`, `IGOD`, and `CPGRAMS` scope boundary), State/UT Revenue Departments, District / Sub-Division appellate offices (`SDO`, `SDM`, `DCLR`, `Assistant Commissioner`, `RDO`, `Collector`), and Local-Body / Village Field Offices (`Talathi`, `Lekhpal`, `Patwari`, `Halka Karamchari`, `VAO`, `Village Officer`, Gram Panchayat `e-Swathu`, and urban municipal property-tax/Khata offices).
- **Representative State/UT profiles:** `MH`, `UP`, `BR`, `KA`, `TN`, `WB`, `GJ`, `RJ`, `KL`, `MP`, `TS`, `DL`, plus an explicit `OTHER` fallback that refuses to substitute another State's rules and points to `IGOD` and `DILRMP`.
- **Transparent edge-case handling:**
  - `conflicting`: Dual-domain or transitioning portals (`RJ` Apna Khata `.rajasthan.gov.in` vs `.raj.nic.in`, `KL` `Ente Bhoomi` vs legacy `e-Rekha`, `MP` `webgis2.mpbhulekh.gov.in` vs `landrecords.mp.gov.in`, `TS` `Bhu Bharati` transition from legacy Dharani).
  - `partial`: `DL` rural revenue villages vs urbanised-village / municipal / DDA frameworks.
  - `outdated`: Aging/superseded portal references (`MH` Mahabhumi example dated `2026-10-15`, `KL` legacy `e-Rekha` dated `2026-09-10`).
  - `unavailable`: District-specific cause lists, camp notices, local challan fees, and city/panchayat tax bylaws (never fabricated).
  - `out_of_scope`: `CPGRAMS` (land revenue is a State subject; does not replace statutory revenue appeals).
- **Official-URL allowlist:** Every clickable external link is checked to be strictly `https://`, credential-free, and hosted on an allowlisted `.gov.in` or `.nic.in` domain (`ALLOWED_OFFICIAL_HOSTS`).
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS`):**
  - `district_notice`: aging > `14` days, outdated > `30` days
  - `ror_mutation_portal`, `appeal_court_portal`, `local_body_portal`: aging > `30` days, outdated > `60` days
  - `grievance_portal`: aging > `45` days, outdated > `90` days
  - `legal_aid_portal`, `directory_portal`: aging > `60` days, outdated > `120` days
  - `statutory_framework`: aging > `120` days, outdated > `180` days
- **Honest date provenance:** `publicationDate` remains `null` wherever an exact primary gazette/circular PDF date is not pinned in this catalog.

### Maintainer Update Procedure

1. Verify target URLs directly on official `.gov.in` / `.nic.in` domains and confirm active HTTPS redirects.
2. Update `lastVerifiedDate` (valid ISO `YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if confirmed from a primary gazette/circular PDF).
3. Record portal migrations or contradictory circulars in `conflictOrGapNote` and set `verificationStatus` accurately (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Update `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only for vetted official government domains.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if the persisted local draft format changes), then re-run unit, UI, SSR, route registry, lint, security lint, and production build checks.

## How Users Report Incorrect Information

1. Open **Tab 2: Sources & Freshness** (or click **Report issue** on any source card).
2. Under **Report incorrect or outdated information (local draft only)**, pick the `sourceId` and issue category, optionally suggest an official HTTPS `.gov.in`/`.nic.in` URL, and describe what changed without entering personal data.
3. Sensitive data is automatically redacted; the formatted draft stays local (never auto-transmitted). Copy it into the repository's **Incorrect Information** GitHub issue template for maintainer verification.

## Verification Commands

```bash
npx vitest run src/features/landRecordMutationWorkflowNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/landRecordMutationWorkflowNavigator src/learn/routes/land-record-mutation-inheritance-appeal-workflow-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/landRecordMutationWorkflowNavigator src/learn/routes/land-record-mutation-inheritance-appeal-workflow-navigator.js
npm run build
```
