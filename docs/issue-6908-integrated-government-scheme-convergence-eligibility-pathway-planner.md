# Integrated Government Scheme Convergence and Eligibility Pathway Planner (`#6908`)

## Scope & Non-Goals

This standalone, jurisdiction-aware civic workflow is auto-discovered via `src/learn/LearnRoutes.jsx` at:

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
       |-- 4-tier authority routing (Central / State-UT / District gap / Rural-Urban-Special Local Body)
       |-- Dynamic State/UT source binding via resolveSchemeSource() / getStateSource()
       |-- Pairwise convergence evaluator (explicit canonical IDs + State geography)
       |     |-- COMPLEMENTARY  (different sectors, no published exclusion)
       |     |-- CONDITIONAL    (explicit top-up / convergence / cap circular)
       |     |-- RESTRICTED     (explicit non-duplication / mutual exclusivity clause)
       |     |-- CONFLICTING    (multi-agency or state-level divergence flagged)
       |     |-- UNKNOWN        (same sector with silence in rules -> NEVER excluded)
       |-- Application sequencer (foundational registry -> base scheme -> dependent top-up)
       |-- De-duplicated document checklist (shared proofs, missing-doc fallback, issuing office)
       |-- Process stages, status explanations, and 6-step safe escalation ladder
       |-- Transparent alerts (conflicts, rural/urban mismatch, unavailable/conflicting/outdated state portals, offline verification pending)
       |-- Source freshness evaluator (missing/malformed/future dates -> unknown)
  -> Point-of-use SourceMetaStrip (authority, URL, last-verified date, geography, rule version, report button)
  -> Optional opt-in local persistence [storage.js] (allowlisted non-sensitive selections only)
  -> In-memory redacted outputs [privacy.js] (private packet, correction draft, CWE-1236-safe public CSV)
```

## Privacy & Security Controls

1. **Zero network submission:** All calculations, checklists, packets, CSV exports, and correction drafts run strictly in browser memory.
2. **Memory-only default:** `localStorage` is untouched unless the user explicitly checks **Save non-sensitive choices on this device**.
3. **Strict persistence allowlist:** `pickPersistableState()` persists only `schemaVersion`, `consentToStoreLocally`, non-identifying enum selections, validated scheme IDs, `hasConflictNotice`, `isOfflineVerifiedPending`, and checked document IDs. Free-text notes, reference hints, observed dates, and correction drafts are never persisted.
4. **Resilient storage fallback:** Blocked, unavailable, corrupted, or outdated-schema storage degrades gracefully to memory-only mode with clear status notices.
5. **Sensitive-data detection & redaction:** Entering emails, phone numbers, Aadhaar-like 12-digit numbers, PAN, voter/passport IDs, reference IDs, GPS coordinates, tokens/passwords, IFSC codes, UPI handles, scheme/ration/account IDs, 9–18 digit numbers, OTPs, or exact currency amounts triggers an accessible `role="alert"` warning and scrubs values before preview or copy.
6. **Public/private separation:** Private preparation packets and correction-report drafts explicitly set `isPublicView: false` and `officialSubmission: false`. Public CSV export contains only catalog metadata projected through `toPublicSourceRecord()`.
7. **XSS & URL safety:** Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `document.write`. External links pass through `safeOfficialUrl()` (HTTPS-only + exact `ALLOWED_OFFICIAL_HOSTS` allowlist) and use `target="_blank" rel="noopener noreferrer"`.

## Jurisdiction Coverage & Honest Gaps

- **Central:** myScheme, India.gov.in services, DBT Bharat, PFMS, UIDAI bank-seeding status, CSC Locator, UMANG (`partial`), PM-JAY (`conflicting` state co-branding variance), PM-KISAN, NFSA/ONORC, PMAY-G, PMAY-U (`partial`), MGNREGA, NSAP (`partial`), e-Shram, NSP, PM SVANidhi, UDID, CPGRAMS, RTI Online, NALSA (15100), plus a transparently retained superseded reference (`legacy-manual-secc-2011`, `outdated`).
- **State / UT (21 mapped + `OTHER` fallback):**
  - Verified URLs: `MH`, `UP`, `RJ`, `GJ`, `BR`, `MP`, `OD`, `AS`, `HP`.
  - Partial coverage: `KA`, `TN`, `KL`, `PB`, `TS`, `CG`, `JH`, `OTHER`.
  - Conflicting / multi-agency variance: `DL`, `WB`, `AP` (`sourceUrl: null`).
  - Unavailable HTTPS URLs: `UK` (`sourceUrl: null`), `HR` (`sourceUrl: null`).
  - State-portal schemes (`state-farmer-topup`, `state-scholarship`) bind dynamically via `resolveSchemeSource()` so another state's portal URL never leaks across jurisdictions.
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

1. Confirm each URL directly over HTTPS on the official `.gov.in` / `.nic.in` portal and check for domain migrations.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if confirmed directly on the primary circular).
3. Record conflicts, outages, naming transitions, or missing HTTPS links in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Add any new hostname to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted preference keys change), then re-run all verification commands below.

## Reporting Incorrect or Outdated Information

1. Open **6. Sources & Corrections** — or click **Report incorrect info** directly on any scheme, authority, convergence finding, process stage, status card, or source card to pre-fill that entry.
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
