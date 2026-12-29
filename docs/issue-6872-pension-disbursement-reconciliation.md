# Pension Disbursement Reconciliation & Missing-Payment Resolution (`#6872`)

## Scope & Non-Goals

This feature adds a standalone, jurisdiction-aware civic workflow at:

- **Route:** `/learn/pension-disbursement-reconciliation-missing-payment-resolution`
- **Auto-discovered route entry:** [`src/learn/routes/pension-disbursement-reconciliation-missing-payment-resolution.js`](../src/learn/routes/pension-disbursement-reconciliation-missing-payment-resolution.js)

It is strictly an **information and navigation aid** — it is **not** a government service, treasury, bank, legal determination, emergency dispatch system, or guarantee of eligibility, disbursement, or outcome.

Existing routes and files (`src/App.jsx`, existing pension guides under `src/features/`, and shared components) were left untouched.

## Files Added

- `src/learn/routes/pension-disbursement-reconciliation-missing-payment-resolution.js`
- `src/features/pensionDisbursementReconciliation/schema.js`
- `src/features/pensionDisbursementReconciliation/privacy.js`
- `src/features/pensionDisbursementReconciliation/catalog.js`
- `src/features/pensionDisbursementReconciliation/engine.js`
- `src/features/pensionDisbursementReconciliation/storage.js`
- `src/features/pensionDisbursementReconciliation/WorkspacePanels.jsx`
- `src/features/pensionDisbursementReconciliation/PensionDisbursementReconciliation.jsx`
- `src/features/pensionDisbursementReconciliation/workspace.css`
- `src/features/pensionDisbursementReconciliation/engineAndPrivacy.test.js`
- `src/features/pensionDisbursementReconciliation/PensionDisbursementReconciliation.test.jsx`
- `src/features/pensionDisbursementReconciliation/PensionDisbursementReconciliation.ssr.test.jsx`
- `docs/issue-6872-pension-disbursement-reconciliation.md`

## Architecture & Data Flow

1. **Client-side only (zero server submission):** Jurisdiction routing, freshness checks, monthly ledger shortfall math, checklist tracking, exports, and correction-draft formatting all run inside the browser. Nothing entered by the user is transmitted to Civic Help Setu servers or government portals.
2. **Consent-gated browser storage (`chs_pension_reconciliation_v1`):**
   - `consentToStoreLocally` defaults to `false` (memory-only mode — clears on tab reload).
   - `localStorage` is written **only** when the user enables opt-in on **Privacy & Storage**.
   - Opting out or clicking **Clear all local data** deletes the saved `localStorage` key immediately.
   - Corrupted JSON, older `schemaVersion`, unavailable storage, and quota exceptions recover cleanly to memory-only mode with a clear user-facing notice.
3. **Automatic minimization & redaction (`privacy.js`):**
   - Real-time warnings and pre-save/pre-export redaction cover OTP/PIN/passwords, emails, UPI IDs, PAN, IFSC codes, 12-digit Aadhaar-like numbers, 11–18 digit bank/account numbers, phone numbers, and ASCII control characters.
   - Official PPO, ticket, or payment references are masked to the last 4 alphanumeric characters (`****1234`).
   - Public catalog CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, leading whitespace/tab/CR) per CWE-1236.
4. **Public-view isolation:**
   - Private ledger entries, notes, exported private JSON summaries, and local report drafts explicitly set `isPublicView: false`.
   - `projectPublicSourceRecord()` structurally excludes any record flagged as private, citizen-submitted, containing user notes/reference hints, or pointing outside `ALLOWED_OFFICIAL_HOSTS`.

## Jurisdiction Coverage & Known Gaps

The workflow models **Central**, **State / UT**, **District**, and **Local-Body** differences without applying one rule universally:

- **Central:** CPAO (Civil), DoPPW, CPENGRAMS, SPARSH (Defence migration split), EPFO EPS-95 & EPFiGMS, Jeevan Pramaan (DLC sync caveat), NSAP, PFMS (`pfms.gov.in` vs legacy `pfms.nic.in` transition note), RBI Integrated Ombudsman (`cms.rbi.org.in`), NALSA free legal aid, and CSC assisted desks.
- **State / UT:** Maharashtra (`SJSA`, `Mahakosh / Sevaarth`, `Aaple Sarkar`), Uttar Pradesh (`SSPY` quarterly release notice, `Jansunwai`), Rajasthan (`RajSSP` separate mandatory physical verification), Bihar (`SSPMIS`), Karnataka (`Seva Sindhu`, `Khajane-2`, `Janaspandana`), Tamil Nadu (`AG (A&E)` migrated to `cag.gov.in/ae/tamil-nadu/en`, legacy `agae.tn.nic.in` explicitly marked `outdated`, `CM Cell`), West Bengal (`Jai Bangla` explicitly marked `unavailable` for intermittent public lookup), and Delhi NCT (split between `Social Welfare`, `WCD`, `PGMS`, and local-body boundary checks).
- **District:** District Treasury / Sub-Treasury / Social Security Office notice placeholder (`unavailable` because live local scrolls are not centrally indexed).
- **Local Body:** NDMC urban local-body example (`online.ndmc.gov.in/wpension/`) and rural Gram Panchayat / BDO verification desk (`out_of_scope` for fund release — verification & forwarding only).

## Source Maintenance & Freshness Policy

- **Host allowlist:** Every external link must be credential-free HTTPS on an allowlisted official domain (`ALLOWED_OFFICIAL_HOSTS` in `privacy.js`).
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):**
  - `district_notice`: aging > `14d`, outdated > `30d`
  - `disbursement_portal`: aging > `30d`, outdated > `60d`
  - `scheme_portal`, `treasury_portal`, `local_body_portal`: aging > `45d`, outdated > `90d`
  - `grievance_portal`, `verification_portal`: aging > `60d`, outdated > `120d`
  - `banking_regulator`, `legal_aid_portal`: aging > `90d`, outdated > `180d`
  - `statutory_framework`: aging > `120d`, outdated > `240d`
- **Honest provenance:** `publicationDate` stays `null` wherever a primary gazette/circular PDF date is not pinned.

### Maintainer Update Procedure

1. Verify each target URL directly on official government/regulator domains (`https://`) and inspect redirects.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if directly confirmed from the primary circular).
3. Record migrations, outages, or contradictory instructions in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Update `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only for vetted official domains.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted state changes), then run the verification suite below.

## How Users Report Incorrect Information

1. Open **Sources & Freshness** (or click **Report incorrect info** directly on any authority card inside **Guided Navigator**).
2. Choose the `sourceId` and issue category, optionally add an official HTTPS government/regulator URL, and describe what changed without personal data.
3. Click **Generate redacted draft** — sensitive values are stripped automatically, and non-allowlisted URLs are blocked.
4. Copy the local draft into the repository's **Incorrect Information** issue template for maintainer verification.

## Verification Commands

```bash
npx vitest run src/features/pensionDisbursementReconciliation/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/pensionDisbursementReconciliation src/learn/routes/pension-disbursement-reconciliation-missing-payment-resolution.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pensionDisbursementReconciliation src/learn/routes/pension-disbursement-reconciliation-missing-payment-resolution.js
npm run build
```
