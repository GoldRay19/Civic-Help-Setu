# Integrated Government Scheme Convergence and Eligibility Pathway Planner (`#6908`)

## Scope & Non-Goals

This standalone, jurisdiction-aware civic workflow is auto-discovered via `src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js` at:

- **Route:** `/learn/integrated-scheme-convergence-eligibility-pathway-planner-6908`
- **Route definition:** [`src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js`](../src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js)

It is strictly an **information and navigation aid**. It is **not** a government service, scheme delivery portal, legal determination, emergency dispatch system, or guarantee of eligibility, sanction, or outcome.

**Zero pre-existing files were modified.** Existing shared helpers are reused read-only:
- `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`)
- `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`)
- `src/services/civicSchemeConvergenceAnalyzerService.js` (`CONVERGENCE_STATUS`, `SCHEME_CONVERGENCE_DISCLAIMER`, `clusterSchemesByBenefitSector`)

## Files Added

- `src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js`
- `src/features/schemeConvergencePathwayPlanner6908/schema.js`
- `src/features/schemeConvergencePathwayPlanner6908/privacy.js`
- `src/features/schemeConvergencePathwayPlanner6908/sources.js`
- `src/features/schemeConvergencePathwayPlanner6908/storage.js`
- `src/features/schemeConvergencePathwayPlanner6908/pathwayEngine.js`
- `src/features/schemeConvergencePathwayPlanner6908/WorkflowPanels.jsx`
- `src/features/schemeConvergencePathwayPlanner6908/SchemeConvergencePathwayPlanner6908.jsx`
- `src/features/schemeConvergencePathwayPlanner6908/workspace.css`
- `src/features/schemeConvergencePathwayPlanner6908/pathwayAndPrivacy.test.js`
- `src/features/schemeConvergencePathwayPlanner6908/SchemeConvergencePathwayPlanner6908.test.jsx`
- `src/features/schemeConvergencePathwayPlanner6908/SchemeConvergencePathwayPlanner6908.ssr.test.jsx`
- `docs/issue-6908-integrated-government-scheme-convergence-eligibility-pathway-planner.md`

## Data Flow Architecture

```text
User selections (strictly in-browser — zero backend transmission)
  -> validatePathwayInput() [schema.js]
  -> resolvePathwayWorkflow() [pathwayEngine.js]
       |-- Dynamic State/UT source binding for state-level schemes
       |     (authority, geography, HTTPS URL, verification status update live)
       |-- 4-tier authority routing (Central / State-UT / District gap / Rural-Urban-Special Local Body)
       |-- Pairwise convergence evaluator (explicit canonical IDs + State geography)
       |     |-- COMPLEMENTARY  (different sectors or explicit coexistence rule)
       |     |-- CONDITIONAL    (top-up / labour convergence / single-card integration)
       |     |-- RESTRICTED     (explicit non-duplication rule, e.g. PMAY-G vs PMAY-U, dual scholarships)
       |     |-- CONFLICTING    (divergent central vs state orders / transition uncertainty)
       |     `-- UNKNOWN        (same benefit sector with no rule — silence NEVER implies exclusion)
       |-- Prerequisite-first application sequencing
       |-- De-duplicated document checklist with watchouts & missing-document fallbacks
       |-- 7 official process stages + 11 plain-language status explanations + 5-step escalation ladder
       `-- Point-of-use official sources + evaluateSourceFreshness()
  -> Privacy minimization & redaction [privacy.js]
       |-- Reuses minimizeForExternal(), stripUrlForSharing(), sanitizePlainText(), safeHttpUrl()
       |-- Domain redaction: IFSC, UPI, bank/ration/family/UAN/ABHA/UDID IDs, long numbers, exact amounts, OTPs
       |-- Private preparation packet & correction drafts -> isPublicView: false, officialSubmission: false
       `-- Public source CSV export -> toPublicSourceRecord() + neutralizeCsvCell() (CWE-1236)
  -> Memory-only state by default [storage.js]
       `-- Optional explicit opt-in -> localStorage key `chs_scheme_convergence_6908_v1`
           (allowlisted non-sensitive schemaVersion, consentToStoreLocally, pathwayInput, checkedDocIds ONLY)
```

## Privacy Safeguards

1. **Zero server submission or file uploads:** All planning, convergence checks, checklists, status decoding, CSV previews, and correction drafts run strictly inside the browser.
2. **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in saves only strictly allowlisted non-sensitive enum/boolean selections and scheme/document checkbox IDs. Free-text notes, reminder hints, observed dates, and correction drafts are **never** persisted.
3. **Revoke & clear:** Turning off consent or clicking **Clear all local data** deletes `chs_scheme_convergence_6908_v1` immediately.
4. **Graceful storage fallback:** Missing `localStorage`, blocked access (`SecurityError`), `QuotaExceededError`, corrupted JSON, and schema mismatches fall back cleanly to memory-only mode with a visible notice.
5. **Sensitive-pattern warnings & automatic redaction:** Entering email, phone, Aadhaar-like, PAN, EPIC/passport, application refs, GPS coordinates, credentials, IFSC, UPI, bank/ration/family/scheme IDs, 9–18 digit numbers, OTPs, or exact currency amounts triggers an accessible `role="alert"` warning and scrubs values before preview or copy.
6. **Public/private separation:** Private preparation packets and correction-report drafts explicitly set `isPublicView: false` and `officialSubmission: false`. Public CSV export contains only catalog metadata projected through `toPublicSourceRecord()`.
7. **XSS & URL safety:** Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `document.write`. External links pass through `safeOfficialUrl()` (HTTPS-only, credential-free, exact `ALLOWED_OFFICIAL_HOSTS` allowlist) and use `target="_blank" rel="noopener noreferrer"`.

## Jurisdiction Coverage & Honest Gaps

- **Central:** myScheme, India.gov.in services, DBT Bharat, PFMS, UIDAI bank-seeding status, CSC Locator, UMANG (`partial`), PM-JAY (`conflicting` state co-branding variance), PM-KISAN, NFSA/ONORC, PMAY-G, PMAY-U (`partial`), MGNREGA, NSAP (`partial`), e-Shram, NSP, PM SVANidhi, UDID, CPGRAMS, RTI Online, NALSA (15100), plus a transparently retained superseded reference (`legacy-manual-secc-2011`, `outdated`).
- **State / UT (21 mapped + `OTHER` fallback):**
  - Verified URLs: `MH`, `UP`, `RJ`, `GJ`, `BR`, `MP`, `OD`, `AS`, `HP`.
  - Partial coverage: `KA`, `TN`, `KL`, `PB`, `TS`, `CG`, `JH`, `OTHER`.
  - Conflicting / multi-agency variance: `DL` (GNCTD/MCD/DDA/central split), `WB` (parallel state schemes), `AP` (naming transition & unconfirmed HTTPS URL — `sourceUrl: null`).
  - Unavailable HTTPS URLs: `UK` (`sourceUrl: null`), `HR` (`sourceUrl: null` — PPP verification noted).
- **Dynamic state binding:** State-level schemes (`state-health-topup`, `state-farmer-topup`, `state-scholarship`) automatically bind to the selected State/UT source so authority, geography, URL, freshness, and gap notices reflect the chosen jurisdiction.
- **District:** `district-collector-gap` (`sourceUrl: null`, `unavailable`) because Collectorate convergence camps, Disability Medical Board slots, and waiting lists are not centrally indexed.
- **Local Body:** Rural Gram Panchayat / Block (`out_of_scope` for policy overrides), Urban ULB / Ward (`out_of_scope`), and Special Cantonment Board / UT / PESA Gram Sabha (`partial`).

## Source Maintenance & Freshness Thresholds

`evaluateSourceFreshness()` computes `fresh`, `aging`, `outdated`, or `unknown` relative to `referenceDate` using `FRESHNESS_THRESHOLDS_DAYS` in `schema.js`. Missing, invalid, or strictly future `lastVerifiedDate` values always return `unknown`. Records marked `verificationStatus: 'outdated'` always report `outdated`.

| Source Category | Aging After | Outdated After |
|---|---|---|
| `district_notice` | > 14 days | > 30 days |
| `local_body_desk` | > 30 days | > 60 days |
| `state_portal` | > 45 days | > 90 days |
| `central_scheme_portal` | > 60 days | > 120 days |
| `dbt_infrastructure` | > 60 days | > 120 days |
| `grievance_redressal` | > 60 days | > 120 days |
| `statutory_framework` | > 120 days | > 240 days |

`publicationDate` remains `null` whenever an exact primary circular PDF date is not pinned.

### Maintainer Update Procedure

1. Confirm each URL directly over HTTPS on the official `.gov.in` / `.nic.in` portal and check for domain migrations (e.g., `.nic.in` → `.dord.gov.in`).
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if confirmed directly on the primary circular).
3. Record conflicts, outages, naming transitions, or missing HTTPS links in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Add any new hostname to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted preference keys change), then re-run all verification commands below.

## Reporting Incorrect or Outdated Information

1. Open **6. Sources & Corrections** — or click **Report incorrect info** directly on any scheme, authority, convergence finding, process stage, status card, or source card to pre-fill that entry (and focus the correction selector).
2. Choose an issue category, optionally add an observed date (`YYYY-MM-DD`) and an allowlisted official HTTPS URL (`.gov.in` / `.nic.in`), and describe what changed without personal data.
3. Click **Generate redacted draft** — sensitive values are stripped automatically and HTTP or unofficial URLs are rejected.
4. Review and copy the local redacted markdown draft (`isPublicView: false`) into the repository's [Incorrect Information issue template](../.github/ISSUE_TEMPLATE/incorrect_information.md).

## Verification Commands

```bash
npx vitest run src/features/schemeConvergencePathwayPlanner6908/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/schemeConvergencePathwayPlanner6908 src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/schemeConvergencePathwayPlanner6908 src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js
npm run build
```
