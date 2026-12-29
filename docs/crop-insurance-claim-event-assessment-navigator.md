# Crop Insurance Claim Event and Assessment Process Navigator (#7491)

## Overview
An independent, responsive, WCAG-accessible civic workflow at `/learn/crop-insurance-claim-event-assessment-navigator` helping farmers and citizens:
1. Configure a claim event scenario (`localized_calamity`, `post_harvest_loss`, `mid_season_adversity`, `prevented_sowing`, `area_yield_shortfall`, `weather_trigger_rwbcis`) across Indian jurisdictions.
2. Distinguish **individual 72-hour intimation** events (plus the 14-day cut-and-spread post-harvest window) from **area-approach / weather-index** triggers.
3. Inspect the assigned assessment track (Joint Farm Survey, Proxy Indicator On-Account Advance, CCE + YES-TECH, or AWS Weather Index) and the multi-tier authority escalation ladder (NCIP/Bank/CSC/KRPH 14447 → Block/Insurer → DLMC/DGRC → SLCCCI/SGRC → CPGRAMS/RTI/IRDAI/NALSA).
4. Review official source provenance, freshness (`verified`, `aging`, `stale`, `expired`, `conflicting`, `missing`, `unavailable`), and human review state without treating uncertain or unavailable records as confirmed facts.
5. Keep **unverified community reports strictly separated** from official guidelines and store user-entered notes strictly locally on-device with automatic PII redaction.

## Non-Duplication & Zero-Conflict Layout
Before implementing `#7491`, existing crop-insurance and crop-loss modules were reviewed:
- `/crop-insurance-claim` (`#1095`): Crop Insurance Claim Evidence and Grievance Preparation Workspace.
- `/crop-loss-compensation-tracker` (`#3805`): Multi-Agency Crop-Loss Compensation Evidence Tracker.
- `#3351`: Crop Insurance Claim Rejection Reason and Appeal Preparation Navigator (service).

This feature adds **15 standalone files** under `src/learn/routes/crop-insurance-claim-event-assessment-navigator.js`, `src/features/cropInsuranceClaimEventAssessmentNavigator/`, and `docs/crop-insurance-claim-event-assessment-navigator.md` with **zero edits** to `src/App.jsx` or any shared registry. Companion tools are cross-linked directly in the UI.

## Architecture
- `src/learn/routes/crop-insurance-claim-event-assessment-navigator.js`: Auto-discovered Learn route entry.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/schema.js`: Enums, strict ISO calendar date checks, masked reference validation, and schema validators rejecting `officiallyConfirmed: true` on local/community records.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/privacy.js`: Allowlisted HTTPS-only official host validator, PII/secret redaction (Aadhaar-like, PAN, email, UPI, phone, high-precision GPS, OTP/secret, bank/IFSC/KCC, labeled names), control-character scrubber, and CWE-1236 CSV formula neutralization.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/catalog.js`: Configurable event/track catalogs, authority escalation ladder, jurisdiction variation profiles (`IN`, `MH`, `JH`, `RJ`, `OD`, `WB`, `OTHER`), dated official source catalog (including stale, expired, conflicting, and unavailable entries), evidence checklist, and separate illustrative community samples.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/engine.js`: Pure logic for freshness evaluation, 72-hour and 14-day window checks, jurisdiction-aware workflow resolution, review-queue summary, segregated official vs community filtering, redacted entry creation, and JSON/CSV/TXT exports.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/storage.js`: Versioned `localStorage` persistence (`chs.crop_insurance_claim_event_assessment_navigator.v1`) with corrupt-JSON recovery, schema re-validation, re-redaction, and SSR/private-mode memory fallback.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/translations.js`: Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary.
- `src/features/cropInsuranceClaimEventAssessmentNavigator/NavigatorPanels.jsx`, `CropInsuranceClaimEventAssessmentNavigator.jsx`, and `workspace.css`: Responsive, keyboard-navigable UI reusing `StandardPageHeader` and `AsyncStatePanel`.

## Freshness & Review Thresholds
Relative to reference date `2026-12-29`:
- `<= 90 days`: `verified` (confirmed-fact eligible only when `reviewState === 'reviewed'` and URL passes allowlist)
- `91–180 days`: `aging`
- `181–365 days`: `stale`
- `> 365 days`: `expired`
- Unallowlisted/non-HTTPS/blank URL or missing verification date: `missing`
- Conflicting disclosures or future verification date: `conflicting`
- Unintegrated external term sheets/APIs: `unavailable`

## Explicit Limitations
- Civic Help Setu is not affiliated with PMFBY, NCIP, any state government, or any insurer.
- It does not file claims/intimations, verify live policy/CCE status, or provide legal advice.
- State-specific crop lists, cutoff dates, district insurer assignments, and RWBCIS weather term sheets are marked uncertain/unavailable rather than fabricated.
- No `<input type="file">` exists; all user records are metadata-only and stay in local browser storage.

## Source Update Workflow
1. Verify the official HTTPS URL belongs to an approved government/regulator domain listed in `ALLOWED_OFFICIAL_HOSTS` inside `privacy.js`.
2. Check effective date, rule/circular version, state/season scope, and any conflicting relief vs insurance disclosures.
3. Update `sourceUrl`, `ruleVersion`, `effectiveDate`, `lastVerifiedDate`, `reviewState`, and `catalogStatus` in `catalog.js`.
4. Run all verification commands below before submitting a PR.

## Automated Verification Commands
```bash
npx vitest run src/features/cropInsuranceClaimEventAssessmentNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/cropInsuranceClaimEventAssessmentNavigator src/learn/routes/crop-insurance-claim-event-assessment-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/cropInsuranceClaimEventAssessmentNavigator src/learn/routes/crop-insurance-claim-event-assessment-navigator.js
npm run build
```

## Manual Verification Checklist
1. Visit `/learn/crop-insurance-claim-event-assessment-navigator` and confirm the header, independence notice, and local-only storage notice appear.
2. On **Workflow Navigator**, select **Rajasthan** + **Weather-Index Trigger (RWBCIS)** and verify conflicting-disclosure and unavailable-record banners appear with no 72-hour requirement.
3. Switch to **Odisha** + **Post-Harvest Loss**, enter an event date and an earlier harvest date more than 14 days prior, and confirm the 14-day warning displays.
4. Select **Other State / UT** and confirm baseline rules are explicitly flagged as unconfirmed for that state.
5. Use `ArrowRight` / `ArrowLeft` / `Home` / `End` keys across tabs to confirm accessible keyboard navigation.
6. On **Official Sources**, filter by freshness (`conflicting`, `stale`, `unavailable`) and verify community reports never appear there.
7. On **Community Reports (Unverified)**, submit a note containing a phone number like `9876543210` and verify it displays `[REDACTED-PHONE]` with `UNVERIFIED COMMUNITY REPORT` and `Officially confirmed: No`.
8. On **Checklist & Local Log**, add a masked entry containing an Aadhaar-like number and verify redaction, preview separation, JSON/CSV/TXT export, and **Clear all local data**.
9. Toggle **हिन्दी** and **Print-compact view** and confirm readable responsive layout on mobile width (~375px).
