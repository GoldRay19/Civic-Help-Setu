# Electricity Meter Replacement Notice and Consumption Dispute Evidence (#6124)

## 1. Existing Codebase Review & Reuse Decision
Before implementing Issue #6124, related repository modules were inspected:
- `src/pages/UtilityMeterEvidenceWorkspace.jsx` (`#4351`) already provides chronological electricity/water meter readings vs. estimated bills, safe metadata-stripped uploads, multi-tier authority search, moderation queue, audit trail, account-isolated consent-gated storage, and existing navigation entries in `src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, and `src/components/RouteMetadata.jsx`.
- `src/pages/ElectricityConsumerWorkspace.jsx`, `src/pages/ElectricityMeterDisputeWorkspace.jsx`, and `src/pages/ElectricityMeterTestingGuidePage.jsx` provide complementary calculators/guides without structured meter-replacement notice tracking.
- `src/data/recordWorkspaces/electricity-bill-dispute.js` (`#3132`) covers bill-line arithmetic and tariff slab checks.

**Decision:** Extend `UtilityMeterEvidenceWorkspace` (`/utility-meter-evidence`, deep-link `?tab=replacement` or `#replacement-notice`) with a distinct, modular **Meter Replacement Notices & Consumption Dispute** tab rather than duplicating pages or modifying conflict-prone routing/navigation files.

## 2. Architecture & Files Added / Updated
- **New data catalog:** `src/data/meterReplacementNoticeData.js`
  - Schema version: `meter-replacement-dispute/v1`.
  - Notice types, meter test types, test request statuses, 5-step guided citizen journey, required-vs-optional evidence checklist, plain-language glossary, and authority-separated source records (`national`, `state`, `district`, `municipal`, `agency`) with `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, `supersededById`, and `versionHistory`.
- **New domain service:** `src/services/meterReplacementNoticeService.js`
  - Validates notices & test requests with strict PII rejection (`hasForbiddenUtilityPII`) and deterministic duplicate-detection fingerprints.
  - Compares pre- vs. post-replacement average billed units, checks old/new meter handoff gaps (missing sealing memo, non-zero opening reading, multiplying factor != 1, unlinked reading drop), and builds a unified chronology with explicit `entryOrigin` labels (`user_entered` vs `officially_confirmed_ref`).
  - Evaluates source verification statuses (`verified`, `stale`, `conflicting`, `incomplete`, `unavailable`, `superseded`, `awaiting_verification`) and filters strictly by jurisdiction boundary.
  - Provides defense-in-depth `redactSensitiveUtilityText()` for logs, downloads, and printable summaries.
- **New UI component:** `src/components/electricity/MeterReplacementNoticePanel.jsx`
  - Renders inside Tab 3 of `UtilityMeterEvidenceWorkspace.jsx` (`id="ume-panel-replacement"`).
- **Minimal targeted updates:**
  - `src/pages/UtilityMeterEvidenceWorkspace.jsx` (adds `replacement` tab, `?tab=replacement` / `#replacement-notice` deep-link, hero quick-action button, and wires replacement arrays into existing account-isolated draft save/clear/restore).
  - `src/services/utilityMeterEvidenceService.js` (`migrateUtilityMeterState` preserves `replacementNotices`, `testRequests`, and `replacementCheckedIds` backward-compatibly with exact v0 rollback).
  - `src/pages/UtilityMeterEvidenceWorkspace.css` (scoped `.ume-mrn-*` styles and `@media print` rules).
  - `docs/utility-meter-evidence-workspace.md` (cross-reference link).

## 3. Source Provenance & Freshness Policy
Only official government/regulator domains verified elsewhere in the repository are cited:
- National: `indiacode.gov.in`, `powermin.gov.in`, `cea.nic.in`, `consumerhelpline.gov.in`
- State: `forumofregulators.gov.in`, `derc.gov.in`, `merc.gov.in`, `uperc.org`
- Agency: `nabl-india.org`

Every source record displays issuing authority, jurisdiction, publication date, effective date, last-verified timestamp, verification status badge, caution banners for missing/conflicting/stale/unavailable/superseded records, and expandable version/amendment history. Superseded records are hidden by default and viewable via the audit toggle.

## 4. Data Minimization & Non-Impersonation Guarantees
- Never requests passwords, OTPs, Aadhaar, PAN, bank credentials, mobile numbers, emails, or unmasked consumer numbers.
- Validation blocks prohibited PII before adding records; `redactSensitiveUtilityText()` scrubs sensitive patterns from exported/printable summaries.
- User-entered notices and test requests are explicitly labelled as user-entered notes and never presented as official live utility case status.
- Civic Help Setu does not submit applications, impersonate a utility/regulator, determine eligibility, or guarantee resolution.

## 5. Known Limitations & Test Notes
- State-specific fees, permissible meter-error percentages, notice periods, and filing deadlines vary by SERC Supply Code and are intentionally not hard-coded.
- No real personal data appears in fixtures, tests, or documentation.
- Interactive DOM tests using `@vitest-environment jsdom` require the `jsdom` package in `node_modules` (SSR rendering and pure unit tests run in Node without `jsdom`).

## 6. Manual QA Checklist
1. Open `/utility-meter-evidence` and click **3. Replacement Notices & Dispute** (or navigate directly to `/utility-meter-evidence?tab=replacement`).
2. Submit an invalid notice (missing authority, replacement date before notice date, or Aadhaar/phone text) and confirm inline `role="alert"` validation blocks it.
3. Log a valid notice, try submitting the same notice again, and confirm duplicate detection blocks it.
4. Confirm every logged notice and test request displays its origin badge (`User-entered note` or `Official reference cited`) and never presents itself as live utility status.
5. Add readings before and after the replacement date in Tab 1, return to Tab 3, and confirm Pre- vs. Post-Replacement Consumption math and Unified Chronology update accurately.
6. Check Jurisdiction Level filters (`national`, `state`, `district`, `municipal`, `agency`), toggle **Show superseded / archived source records**, and expand **Version & Amendment History**.
7. Test **Print Summary** and **Download Redacted Summary (.md)** at 360px, 768px, and 1280px viewports with keyboard-only navigation.
