# Pension Disbursement Reconciliation and Missing-Payment Resolution (`#6892`)

## Scope & Non-Goals

This standalone civic workflow is mounted automatically at:

- **Route:** `/learn/pension-disbursement-reconciliation-resolution-6892`
- **Auto-discovered route entry:** [`src/learn/routes/pension-disbursement-reconciliation-resolution-6892.js`](../src/learn/routes/pension-disbursement-reconciliation-resolution-6892.js)

It is strictly an **information and navigation aid** — it is **not** a government service, treasury, bank, pension regulator, legal determination, emergency dispatch system, or guarantee of eligibility, disbursement, or outcome.

Existing routes and modules (`src/App.jsx`, `src/features/pensionDisbursementReconciliation/` from `#6872`, `src/data/international-support/issue-6852-pension-disbursement-reconciliation.js`, and shared components) remain untouched so this branch stays completely isolated and conflict-free.

## Files Added

- `src/learn/routes/pension-disbursement-reconciliation-resolution-6892.js`
- `src/features/pensionReconciliationGuide6892/schema.js`
- `src/features/pensionReconciliationGuide6892/privacy.js`
- `src/features/pensionReconciliationGuide6892/sources.js`
- `src/features/pensionReconciliationGuide6892/storage.js`
- `src/features/pensionReconciliationGuide6892/workflowEngine.js`
- `src/features/pensionReconciliationGuide6892/WorkflowPanels.jsx`
- `src/features/pensionReconciliationGuide6892/PensionReconciliationGuide6892.jsx`
- `src/features/pensionReconciliationGuide6892/workspace.css`
- `src/features/pensionReconciliationGuide6892/workflowAndPrivacy.test.js`
- `src/features/pensionReconciliationGuide6892/PensionReconciliationGuide6892.test.jsx`
- `src/features/pensionReconciliationGuide6892/PensionReconciliationGuide6892.ssr.test.jsx`
- `docs/issue-6892-pension-disbursement-reconciliation.md`

## Data Flow & Privacy Safeguards

1. **Browser-only execution (zero server transmission):** Jurisdiction routing, freshness evaluation, paise-safe cycle shortfall math, document checklists, status search, redacted packet previews, exports, and correction-report drafts execute entirely inside the user’s browser.
2. **Memory-only default (`chs_pension_reconciliation_6892_v1`):**
   - `consentToStoreLocally` defaults to `false`; nothing is written to `localStorage` until the user explicitly opts in under **Privacy & Storage**.
   - Opting out or clicking **Clear all local data** deletes the saved `localStorage` key immediately.
   - Corrupted JSON, schema-version mismatches, unavailable storage, and quota exceptions recover cleanly to memory-only mode with a clear user-facing notice.
3. **Automatic minimization & redaction (`privacy.js`):**
   - Real-time detection and pre-save/pre-export redaction cover OTP/PIN/passwords/CVV, email addresses, UPI IDs, PAN, IFSC codes, 12–16 digit Aadhaar/VID-like numbers, 9–18 digit bank/account IDs, Indian phone numbers, and ASCII control characters.
   - PPO, ticket, and payment references are masked to the last 4 alphanumeric characters (`****1234`).
   - Public catalog CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, leading whitespace/tab/CR) per CWE-1236.
4. **Public vs. private isolation:**
   - Logged payment cycles, private notes, packet previews, private JSON exports, and correction-report drafts explicitly carry `isPublicView: false`.
   - `toPublicCatalogRecord()` drops any record flagged private, user-submitted, containing personal data/notes/reference hints, or pointing outside `ALLOWED_OFFICIAL_HOSTS`.

## Jurisdiction Coverage & Known Gaps

Covers **Central**, **State / UT**, **District**, and **Local-Body** differences across 8 pension tracks and 15 State/UT profiles:

- **Central:** DoPPW Pensioners’ Portal, Bhavishya, CPAO, CPENGRAMS, SPARSH (migration split warning), Indian Railways / ARPAN (decentralized zonal notice), EPFO EPS-95 & EPFiGMS, PFRDA Pension Sahayak (NPS / UPS / APY), NPS Trust, Protean CRA (legacy `npscra.nsdl.co.in` flagged `outdated`), Jeevan Pramaan (DLC sync caveat), NSAP (`nsap.dord.gov.in` vs legacy `nsap.nic.in`), PFMS (`pfms.gov.in` vs alternate `pfms.nic.in`), RBI Integrated Ombudsman (`cms.rbi.org.in`), NALSA free legal aid, and CSC assisted access.
- **State / UT:** Maharashtra (`SJSA`, `Sevaarth/Mahakosh`, `Aaple Sarkar`), Uttar Pradesh (`SSPY` quarterly cycle warning, `Jansunwai`), Kerala (`Sevana` LSGD active local-body mustering), Odisha (`SSEPD` / `iFMS`), Madhya Pradesh (`Social Security`, `DoPPFI`), Gujarat (`SJE`), Assam (`CAG AG A&E`), Rajasthan (`RajSSP` separate annual physical verification), Bihar (`SSPMIS`), Karnataka (`Seva Sindhu`, `Khajane-2`, `Janaspandana`), Tamil Nadu (`cag.gov.in/ae/tamil-nadu/en`, legacy `agae.tn.nic.in` flagged `outdated`, `CM Cell`), West Bengal (`Jai Bangla` flagged `unavailable`), Delhi NCT (split between `Social Welfare`, `WCD`, `PGMS`, and optional NDMC check), and Telangana (HTTP-only legacy site intentionally excluded and flagged `unavailable`).
- **District:** District Treasury / Sub-Treasury / Social Security notice placeholder (`unavailable` because local failed-scroll notices are not centrally indexed).
- **Local Body:** NDMC urban local-body example (`online.ndmc.gov.in/pension/`) and rural Gram Panchayat / Ward / BDO verification boundary (`out_of_scope` for direct fund release in most States).

## Source Maintenance & Freshness Policy

- **Host allowlist:** All external links must be credential-free `https://` URLs on vetted domains in `ALLOWED_OFFICIAL_HOSTS` (`privacy.js`).
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):**
  - `district_notice`: aging > `14d`, outdated > `30d`
  - `disbursement_portal`: aging > `30d`, outdated > `60d`
  - `scheme_portal`, `treasury_portal`, `local_body_portal`: aging > `45d`, outdated > `90d`
  - `grievance_portal`, `verification_portal`: aging > `60d`, outdated > `120d`
  - `regulator_portal`, `legal_aid_portal`: aging > `90d`, outdated > `180d`
  - `statutory_framework`: aging > `120d`, outdated > `240d`
- **Honest provenance:** `publicationDate` stays `null` wherever a primary circular or gazette PDF date is not pinned.

### Maintainer Update Checklist

1. Verify each target URL directly on official government or regulator HTTPS domains (checking redirects and certificate validity).
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only when confirmed from the primary circular).
3. Document migrations, outages, login gates, or split-department rules in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Update `ALLOWED_OFFICIAL_HOSTS` only for vetted official domains — never add plain `http://` links or third-party look-alikes.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted state changes), then run the verification suite below.

## Reporting Incorrect Information

1. Open **Sources & Report** (or click **Report incorrect info** directly on any source card inside **Decision Guide**).
2. Select the `sourceId` and issue category, optionally provide a replacement official HTTPS URL, and describe what changed without personal data.
3. Click **Generate redacted draft** — sensitive values are stripped automatically, and non-allowlisted URLs are rejected.
4. Review the redacted local draft (`isPublicView: false`) and paste it into the repository’s **Incorrect Information** issue template for maintainer verification.

## Verification Commands

```bash
npx vitest run src/features/pensionReconciliationGuide6892/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/pensionReconciliationGuide6892 src/learn/routes/pension-disbursement-reconciliation-resolution-6892.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pensionReconciliationGuide6892 src/learn/routes/pension-disbursement-reconciliation-resolution-6892.js
npm run build
```
