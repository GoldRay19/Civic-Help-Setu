# Disability Certificate and UDID Cross-Department Service Navigator (`#6911`)

## Scope & Non-Goals

This standalone civic workflow is auto-discovered by `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/disability-certificate-udid-cross-department-service-navigator-6911`
- **Route entry:** [`src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6911.js`](../src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6911.js)

It is strictly an **information and navigation aid**. It is **not** a government service, medical board, railway authority, legal determination, emergency dispatch system, or guarantee of eligibility, disability percentage, approval, or benefit outcome.

Shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, and existing disability/UDID modules) are untouched so this branch remains isolated and conflict-free.

## Files Added

- `src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6911.js`
- `src/features/disabilityUdidNavigator6911/schema.js`
- `src/features/disabilityUdidNavigator6911/privacy.js`
- `src/features/disabilityUdidNavigator6911/sources.js`
- `src/features/disabilityUdidNavigator6911/storage.js`
- `src/features/disabilityUdidNavigator6911/workflowEngine.js`
- `src/features/disabilityUdidNavigator6911/WorkflowPanels.jsx`
- `src/features/disabilityUdidNavigator6911/DisabilityUdidNavigator6911.jsx`
- `src/features/disabilityUdidNavigator6911/workspace.css`
- `src/features/disabilityUdidNavigator6911/workflowAndPrivacy.test.js`
- `src/features/disabilityUdidNavigator6911/DisabilityUdidNavigator6911.test.jsx`
- `src/features/disabilityUdidNavigator6911/DisabilityUdidNavigator6911.ssr.test.jsx`
- `docs/issue-6911-disability-certificate-udid-cross-department-service-navigator.md`

## Data Flow & Privacy Safeguards

```text
User selections (browser only)
  -> validateGuideInput() [schema.js]
  -> resolveJurisdictionWorkflow() [workflowEngine.js]
  -> Point-of-use official sources + freshness badges [sources.js + evaluateSourceFreshness()]
  -> Redaction & reference masking [privacy.js, reusing dataMinimization.js + safeContent.js]
  -> Memory-only state by default [storage.js]
       |-- Optional explicit opt-in -> localStorage key `chs_disability_udid_6911_v1`
       |   (free-text notes are NEVER persisted to localStorage)
       |-- Private packet / JSON / correction drafts -> `isPublicView: false`
       `-- Public catalog CSV -> `toPublicCatalogRecord()` + CWE-1236 formula neutralization
```

Key safeguards:
1. **Zero server transmission:** All routing, freshness checks, Section 59(1) estimates, checklists, status filters, exports, and correction drafts run client-side.
2. **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in persists only non-sensitive selections and checklist toggles; disabling opt-in or clicking **Clear all local data** deletes `chs_disability_udid_6911_v1` immediately.
3. **Graceful storage recovery:** Corrupted JSON, incompatible `schemaVersion`, blocked storage, and quota exceptions fall back cleanly to memory-only mode with a user-visible warning.
4. **Domain-specific redaction (`privacy.js`):** Detects and strips Aadhaar/VID-like numbers, ABHA numbers, UDID/enrolment IDs, labelled medical/identity IDs (MRN, OPD, UHID, PPO, ration card), phone numbers, emails, PAN, IFSC, UPI IDs, OTP/PIN/passwords/tokens, long account numbers (9–18 digits), HTML tags, and control characters. Optional tracking references are masked to the last 4 characters (`****4321`).
5. **Public vs. private isolation:** Private packets and correction drafts carry `isPublicView: false`. `toPublicCatalogRecord()` drops any record marked private, user-submitted, containing personal notes/references, sensitive patterns, or URLs outside `ALLOWED_OFFICIAL_HOSTS`.
6. **CSV formula-injection safety (CWE-1236):** `escapeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, or `\r` (including after leading whitespace) with `'`.

## Jurisdiction Variations & Transparent Edge Cases

- **Tiers represented:** Central (`DEPwD`, `Swavlamban`, `CCPD`, `CPGRAMS`, `Railways`, `NSAP`, `NSP`, `ALIMCO`, `NDFDC`, `DigiLocker`, `myScheme`, `NALSA`), State/UT (15 profiles: `MH`, `KA`, `TN`, `KL`, `DL`, `UP`, `GJ`, `RJ`, `OD`, `BI`, `AS`, `MP`, `WB`, `TS`, `AP` + `OTHER` fallback), District (`Civil Surgeon / CMO / Medical Board / DSWO / DDAWO`), and Local Body (`urban`, `rural`, and `cantonment_or_ut`).
- **Highlighted conflicts & gaps:**
  - **S.O. 6289(E) (published 19 Nov 2026) vs. legacy S.O. 1338(E) (Mar 2024):** Flagged `conflicting` / `outdated` while district hospitals transition.
  - **Indian Railways split:** A UDID card alone does not auto-enable online concession fares; separate verification on `https://divyangjanid.indianrail.gov.in/` with a hospital-stamped concession certificate is required.
  - **NSAP domain split:** Prefers `https://nsap.dord.gov.in/` and marks legacy `https://nsap.nic.in/` as `outdated`.
  - **Bihar (`BI`):** Non-`.gov` commissioner URL intentionally omitted and marked `unverified`.
  - **Madhya Pradesh (`MP`):** Plain-`http://` indexed portal omitted from clickable links and marked `unavailable`.
  - **Uttar Pradesh (`UP`):** Last verified `2026-04-02` (>120d threshold) with dual domain references (`scd.up.gov.in` / `cmsdivyangjan.up.gov.in`); flagged `conflicting` and stale.
  - **Fees & SLAs:** Local fees, diagnostic charges, camp schedules, and citizen-charter SLAs are not invented.

## Source Maintenance Playbook

Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):
- `statutory_rule`: aging > `120d`, stale > `240d`
- `core_portal`, `legal_aid_portal`: aging > `90d`, stale > `180d`
- `department_portal`, `state_portal`, `grievance_portal`: aging > `60d`, stale > `120d`

Update checklist:
1. Open each portal directly and verify live HTTPS resolution on an official `.gov.in`, `.nic.in`, or PSU domain.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only when pinned to the primary circular/gazette PDF).
3. Record domain migrations, outages, transition lags, or split-department steps in `conflictOrGapNote` and set `verificationStatus` honestly.
4. Update `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only for vetted official domains — never add plain `http://` links or third-party look-alikes.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted shape changes) and re-run the verification suite below.

## Correction Reporting

1. Open **Sources & Report** (or click **Report incorrect info** directly on any source card).
2. Choose the affected `sourceId` and issue category, optionally add an allowlisted HTTPS replacement URL, and describe what changed without personal or medical details.
3. Click **Generate redacted draft** — sensitive values are stripped automatically, and non-allowlisted or non-HTTPS URLs are rejected.
4. Submit the redacted draft (`isPublicView: false`) via [`.github/ISSUE_TEMPLATE/incorrect_information.md`](../.github/ISSUE_TEMPLATE/incorrect_information.md) for maintainer review.

## Verification Commands

```bash
npx vitest run src/features/disabilityUdidNavigator6911/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/disabilityUdidNavigator6911 src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6911.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disabilityUdidNavigator6911 src/learn/routes/disability-certificate-udid-cross-department-service-navigator-6911.js
npm run build
```
