# Disaster Relief Application and Multi-Agency Benefit Coordination (`#6890`)

## Scope & Non-Goals

This standalone, jurisdiction-aware civic workflow is auto-discovered via `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/disaster-relief-benefit-coordination-6890`
- **Route definition:** [`src/learn/routes/disaster-relief-benefit-coordination-6890.js`](../src/learn/routes/disaster-relief-benefit-coordination-6890.js)

It is strictly an **information and navigation aid**. It is **not** a government service, disaster relief authority, legal determination, emergency dispatch system, or guarantee of eligibility, disbursement, or outcome.

Zero pre-existing files were modified (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/data/international-support/issue-6850-*`, `src/data/international-support/issue-6870-*`, and existing disaster-relief features remain untouched).

## Files Added

- `src/learn/routes/disaster-relief-benefit-coordination-6890.js`
- `src/features/disasterReliefBenefitCoordination6890/schema.js`
- `src/features/disasterReliefBenefitCoordination6890/privacy.js`
- `src/features/disasterReliefBenefitCoordination6890/sources.js`
- `src/features/disasterReliefBenefitCoordination6890/storage.js`
- `src/features/disasterReliefBenefitCoordination6890/workflowEngine.js`
- `src/features/disasterReliefBenefitCoordination6890/WorkflowPanels.jsx`
- `src/features/disasterReliefBenefitCoordination6890/DisasterReliefBenefitCoordination6890.jsx`
- `src/features/disasterReliefBenefitCoordination6890/workspace.css`
- `src/features/disasterReliefBenefitCoordination6890/workflowAndPrivacy.test.js`
- `src/features/disasterReliefBenefitCoordination6890/DisasterReliefBenefitCoordination6890.test.jsx`
- `src/features/disasterReliefBenefitCoordination6890/DisasterReliefBenefitCoordination6890.ssr.test.jsx`
- `docs/issue-6890-disaster-relief-benefit-coordination.md`

## Data Flow & Privacy Safeguards

```text
User selections (browser only — zero server transmission)
  -> validateGuideInput() [schema.js]
  -> resolveReliefWorkflow() [workflowEngine.js]
       |-- 4-tier authority map (Local / District / State-UT / Central)
       |-- Multi-agency benefit coordination & non-duplication warnings
       |-- 7 official process stages + status decoder + escalation ladder
       |-- Dynamic document checklist with disaster-loss fallback guidance
       `-- Point-of-use official sources + evaluateSourceFreshness()
  -> Privacy minimization & redaction [privacy.js, reusing dataMinimization.js + safeContent.js]
  -> Memory-only state by default [storage.js]
       |-- Optional explicit opt-in -> localStorage `chs_disaster_relief_6890_v1`
       |   (non-sensitive selections and checklist IDs ONLY; notes/references never saved)
       |-- Private JSON preparation packet & correction drafts -> `isPublicView: false`
       `-- Public catalog CSV export -> `toPublicSourceRecord()` + CWE-1236 neutralization
```

Key privacy protections:

1. **Zero backend submission:** All routing, freshness calculations, status searches, checklists, exports, and correction-report drafts run client-side only.
2. **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in saves only allowlisted non-sensitive fields (`schemaVersion`, `consentToStoreLocally`, `guideInput`, `checkedDocIds`). Revoking consent or clicking **Clear all local data** deletes `chs_disaster_relief_6890_v1` immediately.
3. **Graceful storage recovery:** Corrupted JSON, malformed payloads, schema mismatches, blocked storage, and `QuotaExceededError` fall back cleanly to memory-only mode with a user-visible notice.
4. **Domain-specific detection & redaction (`privacy.js`):** Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`). Detects and strips OTP/PIN/passwords/tokens, UPI IDs, IFSC codes, Aadhaar/VID-like numbers (12 or 16 digits), ABHA health IDs, labeled claim/policy/PMFBY/PM-JAY/ration/FIR/case/Khata/Khasra/MRN/account IDs, 9–18 digit bank/account numbers, emails, phone numbers, PAN, exact GPS coordinates, labeled personal names, HTML tags, and ASCII control characters. Optional tracking references are masked to the last 4 alphanumeric characters (`****9876`).
5. **Public vs. private isolation:** Private packets and correction-report drafts set `isPublicView: false`. `toPublicSourceRecord()` structurally rejects any record that is non-public, user-submitted, contains user notes or reference hints, contains sensitive patterns, or links outside `ALLOWED_OFFICIAL_HOSTS`.
6. **CSV formula-injection safety (CWE-1236):** `escapeCsvCell()` neutralizes leading `=`, `+`, `-`, `@`, `\t`, and `\r` (including after leading whitespace).

## Jurisdiction Coverage & Transparent Edge Cases

- **Central / National:** MHA Disaster Management Division (SDRF/NDRF 2022–26 norms + DM Amendment Act, 2025 Section 41A UDMA transition + superseded 2015–20 norms kept visible as `outdated`), NDMA, Sachet CAP alerts, ERSS 112 (`out_of_scope` for dispatch), NDRF, IMD Mausam, CWC, INCOIS, PMFBY (`conflicting` overlap with SDRF input subsidies), PM-KISAN, PMAY-G, PMAY-U, NFSA/ONORC, PM-JAY (`conflicting` overlap with SDRF hospitalization relief), e-Shram, DigiLocker, PFMS (`conflicting` `.nic.in` vs. `.gov.in` & state-treasury lookup note), CPGRAMS, RBI Integrated Ombudsman (`cms.rbi.org.in`), NALSA free legal aid, CSC, and `india.gov.in` fallback.
- **State / UT (20 mapped profiles + `OTHER` fallback):** `OD` (`osdma.org` + `revenue.odisha.gov.in`), `KL` (`sdma.kerala.gov.in`), `AS` (`asdma.assam.gov.in`), `GJ` (`gsdma.org`), `UP` (`rahat.up.nic.in`), `BR` (`bsdma.bihar.gov.in`, `partial`), `MH` (`msdma.maharashtra.gov.in`), `TN` (`tnsmart.tn.gov.in`, `partial`), `RJ` (`dmrelief.rajasthan.gov.in`), `WB` (`wbdmd.gov.in`), `DL` (`ddma.delhi.gov.in`, explicitly noting Delhi NCT exclusion from Section 41A UDMA), `KA` (`ksndmc.org`, `partial`), `AP` (`apsdma.ap.gov.in`), `UK` (`usdma.uk.gov.in`), `HP` (`hpsdma.nic.in`), `MP` (**HTTPS unconfirmed — `sourceUrl: null`, marked `unavailable`**), `CG` (`sdma.cg.gov.in`), `PB` (`revenue.punjab.gov.in`), `TS` (`fire.telangana.gov.in`, `partial`), `JH` (`www.jharkhand.gov.in`, `partial`), and `OTHER` (fallback with explicit gap alert).
- **District:** District Collector / District Magistrate / DDMA / SDM / Tahsildar (`unavailable` live local notice placeholder because event orders, camp lists, and deadlines are not centrally indexed).
- **Local Body:** Urban Local Body / Ward / UDMA Desk vs. Rural Gram Panchayat / Block / Patwari / Lekhpal vs. Cantonment / UT Administration (`out_of_scope` for fund sanction — field verification & forwarding only).

## Source Maintenance & Freshness Policy

- **Allowlist:** Every non-null `sourceUrl` must be credential-free HTTPS on `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):**
  - `district_notice`: aging > `14d`, outdated > `30d`
  - `alert_portal`, `disbursement_portal`, `local_body_desk`: aging > `30d`, outdated > `60d`
  - `state_sdma`, `benefit_portal`, `scientific_warning`: aging > `45d`, outdated > `90d`
  - `grievance_portal`: aging > `60d`, outdated > `120d`
  - `banking_regulator`, `legal_aid_portal`: aging > `90d`, outdated > `180d`
  - `statutory_framework`: aging > `120d`, outdated > `240d`
- **Honest provenance:** `publicationDate` remains `null` whenever an exact primary circular PDF date is not pinned.

### Maintainer Update Procedure

1. Verify each target URL directly on the official government/regulator portal and inspect redirects and HTTPS support.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if confirmed directly on the primary circular).
3. Record transitions, outages, overlaps, or missing HTTPS support in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Add hosts to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if the persisted shape changes), then re-run the verification commands below.

## Reporting Incorrect or Outdated Information

1. Open **Sources & Corrections** (or click **Report incorrect info** directly on any authority or source card).
2. Confirm the `sourceId`, pick an issue category, optionally add an observed date (`YYYY-MM-DD`) and allowlisted HTTPS official URL, and describe what changed without personal data.
3. Click **Generate redacted draft** — sensitive identifiers are automatically stripped and unofficial/HTTP URLs are rejected.
4. Review and copy the local redacted draft (`isPublicView: false`) into the repository's **Incorrect Information** issue template for maintainer verification.

## Verification Commands

```bash
npx vitest run src/features/disasterReliefBenefitCoordination6890/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/disasterReliefBenefitCoordination6890 src/learn/routes/disaster-relief-benefit-coordination-6890.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disasterReliefBenefitCoordination6890 src/learn/routes/disaster-relief-benefit-coordination-6890.js
npm run build
```
