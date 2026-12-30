# Disaster Relief Application and Multi-Agency Benefit Coordination (`#6910`)

## Scope & Non-Goals

This standalone, jurisdiction-aware civic workflow is auto-discovered by `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/disaster-relief-application-coordination-6910`
- **Route definition:** [`src/learn/routes/disaster-relief-application-coordination-6910.js`](../src/learn/routes/disaster-relief-application-coordination-6910.js)

It is strictly an **information and navigation aid**. It is **not** a government service, disaster relief authority, legal determination, emergency dispatch system, or guarantee of eligibility, approval, disbursement, or outcome.

Zero pre-existing shared files were modified (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, and existing disaster-relief features such as `#6890` remain untouched).

## Files Added

- `src/learn/routes/disaster-relief-application-coordination-6910.js`
- `src/features/disasterReliefApplication6910/schema.js`
- `src/features/disasterReliefApplication6910/privacy.js`
- `src/features/disasterReliefApplication6910/storage.js`
- `src/features/disasterReliefApplication6910/sources.js`
- `src/features/disasterReliefApplication6910/workflowEngine.js`
- `src/features/disasterReliefApplication6910/WorkflowPanels.jsx`
- `src/features/disasterReliefApplication6910/DisasterReliefApplication6910.jsx`
- `src/features/disasterReliefApplication6910/workspace.css`
- `src/features/disasterReliefApplication6910/workflowAndPrivacy.test.js`
- `src/features/disasterReliefApplication6910/DisasterReliefApplication6910.test.jsx`
- `src/features/disasterReliefApplication6910/DisasterReliefApplication6910.ssr.test.jsx`
- `docs/issue-6910-disaster-relief-application-benefit-coordination.md`

## Data Flow & Privacy Safeguards

```text
User selections (browser only — zero server transmission)
  -> validateGuideInput() [schema.js]
  -> resolveReliefWorkflow() [workflowEngine.js]
       |-- Central / State / District / Local-Body comparison table + 4-tier sources
       |-- Branching decision-point guidance (notified, survey, prior claim, DBT)
       |-- Multi-agency benefit coordination matrix & non-duplication warnings
       |-- 7 official process stages + searchable status explanations + escalation ladder
       |-- Dynamic document checklist with disaster-loss fallbacks & print view
       `-- Point-of-use official sources + evaluateSourceFreshness()
  -> Privacy minimization & redaction [privacy.js, reusing dataMinimization.js + safeContent.js]
  -> Memory-only state by default [storage.js]
       |-- Optional explicit opt-in -> localStorage `chs_disaster_relief_6910_v1`
       |   (allowlisted non-sensitive selections and checklist IDs ONLY; notes/references never saved)
       |-- Private JSON preparation packet & correction drafts -> `isPublicView: false`
       `-- Public catalog CSV export -> `toPublicSourceRecord()` + CWE-1236 neutralization
```

Key privacy protections:

1. **Zero backend transmission:** All routing, decision guidance, freshness evaluation, checklists, exports, and correction-report drafts execute client-side.
2. **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in saves only allowlisted non-sensitive fields (`schemaVersion`, `consentToStoreLocally`, `guideInput`, `checkedDocIds`). Revoking consent or clicking **Clear all local data** deletes `chs_disaster_relief_6910_v1` immediately.
3. **Graceful storage recovery:** Malformed JSON, non-object payloads, schema version mismatches, inactive consent, blocked storage, and `QuotaExceededError` fall back cleanly to memory-only mode with a visible status notice.
4. **Domain PII detection & redaction (`privacy.js`):** Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`). Detects and strips OTP/PIN/passwords/tokens, UPI IDs, IFSC codes, Aadhaar/VID-like numbers (12 or 16 digits), ABHA health IDs, labeled claim/policy/PMFBY/PM-JAY/ration/FIR/case/Khata/Khasra/MRN/account IDs, 9–18 digit bank/account numbers, emails, phone numbers, PAN, exact GPS coordinates, labeled personal names, HTML tags, and ASCII control characters. Optional tracking references are masked to the last 4 alphanumeric characters (`****9876`).
5. **Public vs. private isolation:** Private packets and correction drafts mark `isPublicView: false`. `toPublicSourceRecord()` structurally rejects private, user-submitted, note-bearing, reference-bearing, sensitive, or non-allowlisted records.
6. **CSV formula-injection protection (CWE-1236):** `escapeCsvCell()` neutralizes leading `=`, `+`, `-`, `@`, `\t`, and `\r` (including after leading spaces/tabs).

## Jurisdiction Coverage & Transparent Edge Cases

- **Central / National:** MHA DM Division (2022–26 SDRF/NDRF norms + DM Amendment Act, 2025 Sec. 41A UDMA transition + superseded 2015–20 norms visibly flagged `outdated`), NDMA, Sachet CAP, ERSS 112 (`out_of_scope` for dispatch), NDRF, IMD, CWC, INCOIS, PMFBY (`conflicting` overlap with SDRF), PM-KISAN, PMAY-G, PMAY-U, NFSA/ONORC, PM-JAY (`conflicting` overlap with SDRF), e-Shram, DigiLocker, PFMS (`conflicting` `.nic.in` vs. `.gov.in` & state-treasury lookup), CPGRAMS, RBI Integrated Ombudsman (`cms.rbi.org.in`), NALSA free legal aid, CSC, and `india.gov.in`.
- **State / UT (20 mapped profiles + `OTHER` fallback):** `OD`, `KL`, `AS`, `GJ`, `UP`, `BR` (`partial`), `MH`, `TN` (`partial`), `RJ`, `WB`, `DL` (explicitly noting Section 41A UDMA exclusion), `KA` (`partial`), `AP`, `UK`, `HP`, `MP` (**HTTPS unconfirmed — `sourceUrl: null`, marked `unavailable`**), `CG`, `PB`, `TS` (`partial`), `JH` (`partial`), and `OTHER` fallback with explicit gap notice.
- **District:** District Collector / DM / DDMA / SDM / Tahsildar (`unavailable` live notice placeholder because local event orders, camp lists, and deadlines change per disaster).
- **Local Body:** Urban Local Body / Ward / UDMA Desk, Rural Gram Panchayat / Block / Patwari / Lekhpal, and Cantonment / UT Administration (`out_of_scope` for fund sanction — field verification & forwarding only).

## Source Maintenance & Freshness Policy

- **Allowlist:** Every non-null `sourceUrl` must be credential-free HTTPS on `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):**
  - `district_notice`: aging > `14d`, outdated > `30d`
  - `alert_portal`, `disbursement_portal`, `local_body_desk`: aging > `30d`, outdated > `60d`
  - `state_sdma`, `benefit_portal`, `scientific_warning`: aging > `45d`, outdated > `90d`
  - `grievance_portal`: aging > `60d`, outdated > `120d`
  - `banking_regulator`, `legal_aid_portal`: aging > `90d`, outdated > `180d`
  - `statutory_framework`: aging > `120d`, outdated > `240d`
- **Honest provenance:** `publicationDate` remains `null` whenever an exact primary circular PDF date is not pinned. Future verification dates trigger `unverified` (clock skew).

### Maintainer Update Procedure

1. Verify each target URL directly on the official government/regulator portal, checking HTTPS support and redirects.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if verified on the primary circular).
3. Record transitions, outages, overlaps, or missing HTTPS support in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Add hosts to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted data shape changes), then re-run verification commands.

## Reporting Incorrect or Outdated Information

1. Open **Sources & Corrections** (or click **Report incorrect info** directly on any authority or source card).
2. Confirm `sourceId`, choose an issue category, optionally add an observed date (`YYYY-MM-DD`) and allowlisted HTTPS official URL, and describe what changed without personal data.
3. Click **Generate redacted draft** — sensitive identifiers are automatically stripped and unofficial/HTTP URLs are rejected.
4. Review and copy the local redacted draft (`isPublicView: false`) into the repository's **Incorrect Information** issue template for maintainer review.

## Verification Commands

```bash
npx vitest run src/features/disasterReliefApplication6910/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/disasterReliefApplication6910 src/learn/routes/disaster-relief-application-coordination-6910.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disasterReliefApplication6910 src/learn/routes/disaster-relief-application-coordination-6910.js
npm run build
```
