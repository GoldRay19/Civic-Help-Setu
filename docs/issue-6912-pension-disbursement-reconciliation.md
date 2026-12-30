# Pension Disbursement Reconciliation and Missing-Payment Resolution (`#6912`)

## Scope & Non-Goals

This standalone, jurisdiction-aware civic workflow is mounted automatically by the Learn route registry at:

- **Route:** `/learn/pension-disbursement-reconciliation-resolution-6912`
- **Route entry:** [`src/learn/routes/pension-disbursement-reconciliation-resolution-6912.js`](../src/learn/routes/pension-disbursement-reconciliation-resolution-6912.js)

It is strictly an **information and navigation aid** — it is **not** a government service, treasury, bank, pension regulator, legal determination, emergency dispatch system, or guarantee of eligibility, disbursement, or outcome.

## Architecture & Reuse

To avoid duplicating 1,200+ lines of vetted government URLs and keep this branch isolated and conflict-free, `src/features/pensionReconciliationResolution6912/adapter.js` reuses the pure domain modules from `src/features/pensionReconciliationGuide6892/` (already on `main`) without modifying any existing file:

- `schema.js`, `privacy.js`, `sources.js`, and `workflowEngine.js` provide the vetted official host allowlist, source catalog, freshness evaluator, sensitive-data detector/redactor, CWE-1236 CSV neutralization, and routing rules.
- `adapter.js` stamps strict Issue `#6912` identity (`FEATURE_ID`, `ISSUE_NUMBER = 6912`, `RULE_VERSION`), binds browser storage strictly to its own key (`chs_pension_reconciliation_6912_v1`), wraps packet/report/JSON exports for `#6912`, and adds `buildJurisdictionMatrix()` to contrast **Central**, **State/UT**, **District**, and **Local-Body** responsibilities side by side.
- `PensionReconciliationResolution6912.jsx` and `WorkflowSteps.jsx` implement the responsive 5-step guided workflow (`Decision Guide` -> `Reconciliation` -> `Docs & Statuses` -> `Sources & Report` -> `Privacy & Storage`) with keyboard navigation, offline handling, loading/error/empty states, and point-of-use official links with freshness badges.

## Files Added

- `src/learn/routes/pension-disbursement-reconciliation-resolution-6912.js`
- `src/features/pensionReconciliationResolution6912/adapter.js`
- `src/features/pensionReconciliationResolution6912/workspace.css`
- `src/features/pensionReconciliationResolution6912/WorkflowSteps.jsx`
- `src/features/pensionReconciliationResolution6912/PensionReconciliationResolution6912.jsx`
- `src/features/pensionReconciliationResolution6912/resolutionAndPrivacy.test.js`
- `src/features/pensionReconciliationResolution6912/PensionReconciliationResolution6912.test.jsx`
- `src/features/pensionReconciliationResolution6912/PensionReconciliationResolution6912.ssr.test.jsx`
- `docs/issue-6912-pension-disbursement-reconciliation.md`

## Data Flow & Privacy Safeguards

1. **Browser-only execution (zero server transmission):** Jurisdiction routing, freshness evaluation, paise-safe cycle shortfall math, checklists, status lookups, redacted packet previews, CSV/JSON exports, and correction-report drafts run entirely client-side.
2. **Memory-only default (`chs_pension_reconciliation_6912_v1`):**
   - `consentToStoreLocally` defaults to `false`; nothing is written to `localStorage` until the user opts in under **Step 5 — Privacy & Storage**.
   - Opting out or clicking **Clear all local data** deletes the key immediately.
   - Corrupted JSON, outdated `schemaVersion`, missing/unavailable storage, and quota exceptions recover cleanly into memory-only mode with a clear user-facing notice.
3. **Minimization & automatic redaction:**
   - Sensitive patterns (OTP/PIN/password/CVV, emails, UPI handles, PAN, IFSC, 12–16 digit Aadhaar/VID-like numbers, 9–18 digit bank/account numbers, Indian phone numbers, and ASCII control characters) are detected and redacted before saving or exporting.
   - PPO/ticket references are masked to the last 4 alphanumeric characters (`****1234`).
   - Public catalog CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, leading whitespace/tab/CR) per CWE-1236.
4. **Public vs. private isolation:**
   - Logged cycles, private notes, escalation packet drafts, private JSON exports, and correction-report drafts carry `isPublicView: false`.
   - `toPublicCatalogRecord()` rejects private/user-submitted records, records containing personal notes/reference hints, and any URL outside `ALLOWED_OFFICIAL_HOSTS`.

## Jurisdiction Coverage & Known Gaps

Represents **Central**, **State/UT**, **District**, and **Local-Body** boundaries across 8 pension tracks and 15 State/UT profiles (plus `OTHER` fallback):

- **Central:** DoPPW, Bhavishya, CPAO, CPENGRAMS, SPARSH (migration split warning), Indian Railways ARPAN (decentralized zonal notice), EPFO EPS-95 & EPFiGMS, PFRDA Pension Sahayak / NPS Trust / Protean CRA (legacy `npscra.nsdl.co.in` flagged `outdated`), Jeevan Pramaan, NSAP (`nsap.dord.gov.in` vs legacy `nsap.nic.in`), PFMS (`pfms.gov.in` vs `pfms.nic.in`), RBI Integrated Ombudsman (`cms.rbi.org.in`), NALSA legal aid, and CSC assisted desks.
- **State / UT:** Maharashtra, Uttar Pradesh (quarterly cycle warning), Kerala (`Sevana` active LSGD local-body role), Odisha, Madhya Pradesh, Gujarat, Assam, Rajasthan (separate annual physical verification), Bihar, Karnataka, Tamil Nadu (migrated `cag.gov.in/ae/tamil-nadu/en` vs legacy `agae.tn.nic.in`), West Bengal (`Jai Bangla` intermittent availability flagged `unavailable`), Delhi NCT (split Social Welfare vs WCD + optional NDMC check), and Telangana (HTTP-only legacy site excluded and flagged `unavailable`).
- **District:** District Treasury / Sub-Treasury / Social Security notice placeholder (`unavailable` because local failed-scroll notices are not centrally indexed).
- **Local Body:** NDMC urban local-body example and Gram Panchayat / Ward / BDO verification boundary (`out_of_scope` for direct fund release in most States).

## Source Maintenance & Freshness Policy

- **Host allowlist:** Only credential-free `https://` URLs on vetted government/regulator hosts in `ALLOWED_OFFICIAL_HOSTS` are rendered or exported.
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS`):**
  - `district_notice`: aging > `14d`, outdated > `30d`
  - `disbursement_portal`: aging > `30d`, outdated > `60d`
  - `scheme_portal`, `treasury_portal`, `local_body_portal`: aging > `45d`, outdated > `90d`
  - `grievance_portal`, `verification_portal`: aging > `60d`, outdated > `120d`
  - `regulator_portal`, `legal_aid_portal`: aging > `90d`, outdated > `180d`
  - `statutory_framework`: aging > `120d`, outdated > `240d`
- **Honest provenance:** `publicationDate` stays `null` unless confirmed directly from a primary circular or gazette PDF.

### Maintainer Update Checklist

1. Verify each URL directly on the official HTTPS government or regulator domain (checking redirects and certificate validity).
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only when confirmed from the primary circular) in `src/features/pensionReconciliationGuide6892/sources.js`.
3. Record migrations, outages, login gates, or split-department rules in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Add only vetted official domains to `ALLOWED_OFFICIAL_HOSTS` — never plain `http://` links or third-party portals.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` for persisted state changes) and re-run verification commands.

## Reporting Incorrect Information

1. Open **Step 4 — Sources & Report** (or click **Report incorrect info** directly on any source card).
2. Select the source entry and issue category, optionally enter a replacement official HTTPS URL, and describe what changed without personal data.
3. Click **Generate redacted correction draft** — sensitive values are stripped automatically and non-allowlisted URLs are rejected.
4. Review the local redacted draft (`isPublicView: false`) and submit it via the repository's **Incorrect Information** issue template.

## Verification Commands

```bash
npx vitest run src/features/pensionReconciliationResolution6912/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/pensionReconciliationResolution6912 src/learn/routes/pension-disbursement-reconciliation-resolution-6912.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pensionReconciliationResolution6912 src/learn/routes/pension-disbursement-reconciliation-resolution-6912.js
npm run build
```
