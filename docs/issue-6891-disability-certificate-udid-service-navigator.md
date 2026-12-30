# Disability Certificate and UDID Cross-Department Service Navigator (`#6891`)

## Scope & Non-Goals

This standalone civic workflow is mounted automatically via `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/disability-certificate-udid-cross-department-service-navigator-6891`
- **Auto-discovered route entry:** [`src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6891.js`](../src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6891.js)

It is strictly an **information and navigation aid**. It is **not** a government service, medical board, railway authority, legal determination, emergency dispatch system, or guarantee of eligibility, disability percentage, approval, or benefit outcome.

Existing modules and shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/data/international-support/issue-6871-*`, `src/data/international-support/issue-6851-*`, and `src/features/disabilityUdidNavigator/*` from `#7271`) remain completely untouched so this branch stays isolated and conflict-free.

## Files Added

- `src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6891.js`
- `src/features/disabilityUdidNavigator6891/schema.js`
- `src/features/disabilityUdidNavigator6891/privacy.js`
- `src/features/disabilityUdidNavigator6891/sources.js`
- `src/features/disabilityUdidNavigator6891/storage.js`
- `src/features/disabilityUdidNavigator6891/workflowEngine.js`
- `src/features/disabilityUdidNavigator6891/WorkflowPanels.jsx`
- `src/features/disabilityUdidNavigator6891/DisabilityUdidNavigator6891.jsx`
- `src/features/disabilityUdidNavigator6891/workspace.css`
- `src/features/disabilityUdidNavigator6891/workflowAndPrivacy.test.js`
- `src/features/disabilityUdidNavigator6891/DisabilityUdidNavigator6891.test.jsx`
- `src/features/disabilityUdidNavigator6891/DisabilityUdidNavigator6891.ssr.test.jsx`
- `docs/issue-6891-disability-certificate-udid-service-navigator.md`

## Data Flow & Privacy Safeguards

```text
User selections (browser only)
  -> validateGuideInput() [schema.js]
  -> resolveJurisdictionWorkflow() [workflowEngine.js]
  -> Point-of-use official sources + freshness badges [sources.js + evaluateSourceFreshness()]
  -> Redaction & reference masking [privacy.js, reusing dataMinimization.js + safeContent.js]
  -> Memory-only state by default [storage.js]
       |-- Optional explicit opt-in -> localStorage key `chs_disability_udid_6891_v1`
       |   (free-text notes are NEVER persisted to localStorage)
       |-- Private packet / JSON / correction drafts -> `isPublicView: false`
       `-- Public catalog CSV -> `toPublicCatalogRecord()` + CWE-1236 formula neutralization
```

Key safeguards:
1. **Zero server transmission:** All routing, freshness calculations, Section 59(1) estimates, checklists, status searches, exports, and correction-report drafts run entirely client-side.
2. **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in stores only non-sensitive selections and checklist toggles; disabling opt-in or clicking **Clear all local data** deletes `chs_disability_udid_6891_v1` immediately.
3. **Graceful storage recovery:** Corrupted JSON, incompatible `schemaVersion`, blocked storage, and quota exceptions fall back cleanly to memory-only mode with a user-visible notice.
4. **Domain-specific redaction (`privacy.js`):** Detects and strips Aadhaar/VID-like numbers, ABHA numbers, UDID/enrolment IDs, labelled medical/identity IDs (MRN, OPD, UHID, PPO, ration card), phone numbers, emails, PAN, IFSC, UPI IDs, OTP/PIN/passwords/tokens, long account numbers (9–18 digits), HTML tags, and control characters. Optional tracking references are masked to the last 4 characters (`****4321`).
5. **Public vs. private isolation:** Private packets, private JSON exports, and correction-report drafts carry `isPublicView: false`. `toPublicCatalogRecord()` drops any record marked private, user-submitted, containing personal notes/references, sensitive patterns, or URLs outside `ALLOWED_OFFICIAL_HOSTS`.
6. **CSV formula-injection safety (CWE-1236):** `escapeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, or `\r` (including after leading whitespace) with `'`.

## Jurisdiction Variations & Transparent Edge Cases

- **Tiers represented:** Central (`DEPwD`, `Swavlamban`, `CCPD`, `CPGRAMS`, `Railways`, `NSAP`, `NSP`, `ALIMCO`, `NDFDC`, `DigiLocker`, `myScheme`, `NALSA`), State/UT (15 profiles: `MH`, `KA`, `TN`, `KL`, `DL`, `UP`, `GJ`, `RJ`, `OD`, `BI`, `AS`, `MP`, `WB`, `TS`, `AP` + `OTHER` fallback), District (`Civil Surgeon / CMO / Medical Board / DSWO / DDAWO`), and Local Body (`Municipal Corporation / Municipality / Ward Secretariat` vs. `Gram Panchayat / Block / Taluka / Village Secretariat` vs. `Cantonment / UT`).
- **Highlighted real-world conflicts & gaps:**
  - **S.O. 6289(E) (published 19 Nov 2026) vs. legacy S.O. 1338(E) (Mar 2024):** Marked `conflicting` / `outdated` because district hospitals may transition at different speeds.
  - **Indian Railways split:** A UDID card alone does not auto-enable online concession fares; residents must complete separate verification on `https://divyangjanid.indianrail.gov.in/` with a hospital-stamped concession certificate.
  - **NSAP domain split:** Prefers `https://nsap.dord.gov.in/` while flagging legacy `https://nsap.nic.in/` as `outdated`.
  - **Bihar (`BI`):** Non-`.gov` commissioner URL intentionally omitted and marked `unverified`.
  - **Madhya Pradesh (`MP`):** Indexed portal served over plain `http://` intentionally omitted from clickable links and marked `unavailable`.
  - **Uttar Pradesh (`UP`):** Last verified `2026-04-02` (>120d threshold) with dual domain references (`scd.up.gov.in` / `cmsdivyangjan.up.gov.in`); flagged `conflicting` and stale.
  - **Fees & SLAs:** District fees, diagnostic charges, camp dates, and local citizen-charter SLAs are not invented; users are directed to verify locally.

## Source Maintenance Playbook

Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):
- `statutory_rule`: aging > `120d`, stale > `240d`
- `core_portal`, `legal_aid_portal`: aging > `90d`, stale > `180d`
- `department_portal`, `state_portal`, `grievance_portal`: aging > `60d`, stale > `120d`

Update checklist:
1. Open each target portal directly and confirm live HTTPS resolution on an official `.gov.in`, `.nic.in`, or PSU domain.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only when pinned to the primary circular/gazette PDF).
3. Record domain migrations, outages, transition lags, or split-department requirements in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, `unverified`, or `out_of_scope`).
4. Update `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only for vetted official domains — never add plain `http://` links or third-party look-alikes.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted state shape changes) and re-run the verification suite below.

## Correction Reporting

1. Open **Sources & Report** (or click **Report incorrect info** directly on any source card in **Decision Guide** or **Cross-Department**).
2. Choose the affected `sourceId` and issue category, optionally add a replacement allowlisted HTTPS URL, and describe what changed without personal or medical details.
3. Click **Generate redacted draft** — sensitive values are stripped automatically, and non-allowlisted or non-HTTPS URLs are rejected.
4. Review the private draft (`isPublicView: false`) and submit it via [`.github/ISSUE_TEMPLATE/incorrect_information.md`](../.github/ISSUE_TEMPLATE/incorrect_information.md) for maintainer review.

## Accessibility & Verification States

- Responsive mobile-first layout (`44px` minimum touch targets, horizontal scroll wrapper for data tables, `prefers-reduced-motion`, and `@media print`).
- Skip link, semantic landmarks/tables with `<caption>`, explicit `<label htmlFor>` bindings, live `aria-live` status regions, `aria-invalid`/`aria-describedby` validation messaging, and roving-`tabIndex` ARIA tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`).
- Non-color-only freshness badges (`[OK]`, `[PARTIAL]`, `[CONFLICT]`, `[OUTDATED]`, `[UNAVAILABLE]`, `[UNVERIFIED]`, `[STALE]`, `[AGING]`).
- Tested `loading`, `error` (with retry), `empty` (with filter reset), `validation`, and `offline` states.

## Verification Commands

```bash
npx vitest run src/features/disabilityUdidNavigator6891/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/disabilityUdidNavigator6891 src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6891.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disabilityUdidNavigator6891 src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6891.js
npm run build
```
