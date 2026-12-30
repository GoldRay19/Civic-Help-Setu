# Time-Bound Public Grievance Escalation and Appeal Tracker (`#6909`)

## Scope & Non-Goals

This standalone, jurisdiction-aware civic workflow is auto-discovered via `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/time-bound-public-grievance-escalation-appeal-tracker-6909`
- **Route definition:** [`src/learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js`](../src/learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js)

It is strictly an **information and navigation aid**. It is **not** a government service, grievance portal, legal determination, emergency dispatch system, or guarantee of eligibility, service delivery, or appeal outcome.

Zero pre-existing files were modified (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `package.json`, and existing `#6889` files remain untouched).

## Files Added

- `src/learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js`
- `src/features/publicGrievanceEscalationTracker6909/schema.js`
- `src/features/publicGrievanceEscalationTracker6909/privacy.js`
- `src/features/publicGrievanceEscalationTracker6909/sources.js`
- `src/features/publicGrievanceEscalationTracker6909/storage.js`
- `src/features/publicGrievanceEscalationTracker6909/workflowEngine.js`
- `src/features/publicGrievanceEscalationTracker6909/WorkflowPanels.jsx`
- `src/features/publicGrievanceEscalationTracker6909/PublicGrievanceEscalationTracker6909.jsx`
- `src/features/publicGrievanceEscalationTracker6909/workspace.css`
- `src/features/publicGrievanceEscalationTracker6909/workflowAndPrivacy.test.js`
- `src/features/publicGrievanceEscalationTracker6909/PublicGrievanceEscalationTracker6909.test.jsx`
- `src/features/publicGrievanceEscalationTracker6909/PublicGrievanceEscalationTracker6909.ssr.test.jsx`
- `docs/issue-6909-time-bound-public-grievance-escalation-appeal-tracker.md`

## Data Flow & Privacy Safeguards

```text
User selections (browser only — zero server transmission)
  -> validateGuideInput() / validateTimelineInput() [schema.js]
  -> resolveGrievanceWorkflow() [workflowEngine.js]
       |-- 4-tier authority map (Central / State-UT / District / Local Body)
       |-- Specialized statutory/sector track separation (RTI, RBI CMS, NCH, CVC)
       |-- Rule-based escalation decision checkpoint (getEscalationDecision())
       |-- 7 official process stages + calendar vs working-day SLA/appeal estimator
       |-- Dynamic document preparation checklist + lost-acknowledgement fallback
       |-- 11 status explanations with escalation-vs-wait guidance
       `-- Point-of-use official sources + evaluateSourceFreshness()
  -> Privacy minimization & redaction [privacy.js, reusing dataMinimization.js + safeContent.js]
  -> Memory-only state by default [storage.js]
       |-- Optional explicit opt-in -> localStorage `chs_grievance_escalation_6909_v1`
       |   (allowlisted non-sensitive guideInput + checkedDocIds ONLY; notes/refs/dates excluded)
       |-- Private preparation packet & correction drafts -> `isPublicView: false`, `officialSubmission: false`
       `-- Public source catalog CSV export -> toPublicSourceRecord() + CWE-1236 neutralization
```

Key safeguards:

1. **Zero backend submission:** All routing, decision checkpoints, SLA/appeal estimates, checklists, status lookups, exports, and correction drafts execute strictly in the browser.
2. **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in saves only allowlisted non-sensitive fields (`schemaVersion`, `consentToStoreLocally`, `guideInput`, `checkedDocIds`) via `pickPersistableState()`. Free-text notes, reference hints, filing dates, and correction drafts are never stored. Revoking consent or clicking **Clear all local data** deletes `chs_grievance_escalation_6909_v1` immediately.
3. **Graceful storage recovery:** Corrupted JSON, schema mismatches, blocked `localStorage`, and `QuotaExceededError` fall back cleanly to memory-only mode with a user-visible notice.
4. **Domain-specific redaction (`privacy.js`):** Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`). Detects and redacts secrets/tokens, emails, phone numbers, Aadhaar (12-digit), VID/card-like 16-digit numbers, PAN, Voter ID/Passport, OTP/PIN/passcode patterns, UPI handles, IFSC codes, bank/account numbers (9–18 digits), portal registration codes (e.g. `DEPT/E/2026/12345`), labeled grievance/RTI/FIR/account references, GPS coordinates, labeled personal names, HTML/script tags, and ASCII control characters.
5. **Public/private separation:** Private preparation packets and correction drafts carry `isPublicView: false`, `transmittedToServer: false`, and `officialSubmission: false`. Public CSV exports project strictly through `toPublicSourceRecord()` (catalog metadata including `dayCountBasis` only) with CWE-1236 formula-injection neutralization (`neutralizeCsvCell()`).
6. **Strict outbound URL validation:** Every non-null `sourceUrl` and optional correction-draft URL must be credential-free HTTPS matching `ALLOWED_OFFICIAL_HOSTS` (`validateOfficialUrl()`), with query strings and fragments stripped before rendering/exporting.

## Jurisdiction Coverage & Transparency Policy

- **Central:**
  - `central-cpgrams-2024`: DARPG OM `F.No. S-15/21/2021-(PG)-DARPG (e-7085)` (`2024-08-23`) — 21 calendar-day max redressal (3-day urgent/priority), 30-day appeal filing after rating closure "Poor", 30-day appeal disposal, interim ATR requirement, ban on bare "does not pertain" closures. Marked `conflicting` intentionally to alert users about older ministry pages still showing 30/45/60 days.
  - `central-cpgrams-legacy-30d`: Retained transparently with `verificationStatus: 'outdated'` so superseded 30/45/60-day notices are flagged instead of silently hidden.
  - `central-darpg-policy`, `central-rti-online` (RTI Act, 2005), `central-cvc` (CVC Act, 2003), `central-rbi-cms` (RB-IOS, 2021), `central-consumer-nch` (helpline 1915), `central-nalsa` (helpline 15100), and `central-india-gov`.
- **State / UT (21 mapped + `OTHER` fallback):**
  - `MH` (`grievances.maharashtra.gov.in`, RTS Act 2015, `working_days`), `BR` (`lokshikayat.bihar.gov.in`, 2015 Act / 60 `working_days`), `KA` (`sakala.kar.nic.in`, `partial`, `working_days`), `UP` (`jansunwai.up.nic.in`, 1076, `calendar_days`), `RJ` (`sampark.rajasthan.gov.in`, 181), `DL` (`pgms.delhi.gov.in`, `conflicting` multi-agency split across GNCTD/MCD/DDA/Delhi Police), `MP` (`cmhelpline.mp.gov.in`, RTPS 2010, `working_days`), `TN` (`cmhelpline.tn.gov.in`, `partial`, `calendar_days`), `WB` (`bsk.wb.gov.in`, `partial`), `PB` (`connect.punjab.gov.in`, `partial`), `OD` (`janasunani.odisha.gov.in`), `GJ` (`swagat.gujarat.gov.in`), `AP` (`meekosam.ap.gov.in`, `conflicting` Meekosam/Spandana naming overlap), `TS` (`prajavani.cgg.gov.in`, `partial`), `KL` (`cmo.kerala.gov.in`, `partial`), `AS` (`sewasetu.assam.gov.in`, `working_days`), `UK` (`cmhelpline.uk.gov.in`), `HP` (`cmsankalp.hp.gov.in`), `HR` (**HTTPS unconfirmed — `sourceUrl: null`, marked `unavailable`**), `CG` (`cgstate.gov.in`, `partial` — Lok Aayog physical desk), `JH` (`sarkaraapkedwar.jharkhand.gov.in`, `partial`), and `OTHER` (fallback with explicit gap notice).
- **District:** `district-live-notice-gap` (`sourceUrl: null`, `unavailable`) because live Collectorate rosters, weekly Grievance Day schedules, and appellate orders are not centrally indexed.
- **Local Body:** `local-urban-ulb`, `local-rural-panchayat`, and `local-cantonment-ut` (`out_of_scope` for higher appellate adjudication — frontline verification, receipt issuance, and forwarding only).

## Source Maintenance & Freshness Thresholds

`evaluateSourceFreshness()` in `workflowEngine.js` computes `fresh`, `aging`, `outdated`, or `unknown` relative to `referenceDate` using `FRESHNESS_THRESHOLDS_DAYS` in `schema.js`:

| Category | Aging threshold | Outdated threshold |
|---|---|---|
| `district_notice` | > 14 days | > 30 days |
| `local_body_desk` | > 30 days | > 60 days |
| `state_portal` | > 45 days | > 90 days |
| `grievance_portal` | > 60 days | > 120 days |
| `sector_ombudsman` | > 90 days | > 180 days |
| `statutory_framework` | > 120 days | > 240 days |

`publicationDate` remains `null` whenever an exact primary circular PDF date is not pinned. Future or unparseable `lastVerifiedDate` values produce `unknown` instead of silently appearing fresh.

### Maintainer Update Procedure

1. Verify each target URL directly on the official `.gov.in` / `.nic.in` / `.org.in` portal (confirm HTTPS and check redirects).
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, `dayCountBasis` (`calendar_days`, `working_days`, or `unspecified`), and `publicationDate` (only when confirmed on the primary circular).
3. Record transitions, outages, naming overlaps, or missing HTTPS support in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Add a new hostname to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted keys change), then re-run verification commands below.

## Reporting Incorrect or Outdated Information

1. Open **6. Sources & Corrections** (or click **Report incorrect info** directly on any authority/source card to pre-fill and focus its `sourceId`).
2. Select an issue category, optionally add an observed date (`YYYY-MM-DD`) and an allowlisted official HTTPS URL, and describe what changed without personal data.
3. Click **Generate redacted draft** — sensitive patterns are stripped and HTTP/unofficial URLs are rejected.
4. Review and copy the local redacted markdown draft (`isPublicView: false`) into the repository's [Incorrect Information issue template](../.github/ISSUE_TEMPLATE/incorrect_information.md) for maintainer review.

## Verification Commands

```bash
npx vitest run src/features/publicGrievanceEscalationTracker6909/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicGrievanceEscalationTracker6909 src/learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicGrievanceEscalationTracker6909 src/learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js
npm run build
```
