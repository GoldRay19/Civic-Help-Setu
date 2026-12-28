# Agricultural Crop-Loss Compensation Evidence & Multi-Agency Claim Tracker (#3805)

A state-aware civic workflow for separating Crop Insurance (PMFBY/RWBCIS), Disaster Relief (SDRF/NDRF), and State-Funded Crop Relief Schemes (such as JRFRY), managing source-season versioning with dated official sources, organizing crop-loss inventory and evidence privately, tracking inspections, notices, responses, and appeals chronologically, generating printable case summaries, and flagging missing, stale, changed, or conflicting rules for human verification.

## Routes & Key Files

- **Routes**: `/crop-loss-compensation-tracker`, `/crop-loss-evidence-tracker`, `/multi-agency-crop-claim-tracker` (registered in `src/App.jsx`, `src/utils/diagnostics.js`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, and `src/pages/Services.jsx`)
- **Data Model, Source-Season Fixtures & Multilingual Copy**: `src/data/cropLossCompensationData.js`
- **Domain Service, Agency Separation, Chronology & Review Store**: `src/services/cropLossCompensationService.js`
- **Consent-Gated Local Storage**: `src/services/cropLossCompensationStorage.js` (allowlisted as `chs_crop_loss_compensation_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Workspace UI & Print / Low-Bandwidth Styles**: `src/pages/CropLossCompensationTrackerPage.jsx`, `src/pages/CropLossCompensationTrackerPage.css`
- **Tests**:
  - `src/services/cropLossCompensationService.test.js`
  - `src/services/cropLossCompensationStorage.test.js`
  - `src/pages/CropLossCompensationTrackerPage.test.jsx`

## Architecture & Authoritative Guardrails

1. **Multi-Agency & Three-Tier Rule Separation**
   - `buildLayeredCropLossPlan()` strictly separates Central rules (`RULE_SCOPE_TIER.CENTRAL` — PMFBY Revamped Operational Guidelines 2020, MHA SDRF/NDRF disaster norms, CPGRAMS/NALSA, IMD/SACHET), State rules (`RULE_SCOPE_TIER.STATE` — Maharashtra, Jharkhand JRFRY, Uttar Pradesh Rahat, Rajasthan, Tamil Nadu, Bihar, West Bengal), and Local District/Tehsil procedures (`RULE_SCOPE_TIER.LOCAL`).
   - Rules and routing cards are simultaneously separated across compensation channels (`CROP_INSURANCE_PMFBY`, `DISASTER_RELIEF_SDRF_NDRF`, `STATE_CROP_RELIEF`, and `GRIEVANCE_AND_LEGAL_AID`) so commercial insurance dockets and Revenue panchnama files are never merged or conflated.
   - Every rule carries `authority`, `geography` (`JURISDICTION_LAYER`: `National`, `State`, `District`, `Block / Tehsil / Local Body`, `Agency-specific`), `seasonScope`, `effectivePeriod` (`effectiveDate`, `lastVerifiedAt`, `expiresAt`, `supersededBy`, `supersedes`), `officialSource` (`citation`, `publisher`, `url`, `publicationDate`, `linkHealth`), and `amendmentHistory`.
2. **Dated Official-Source, Source-Season Versioning & Non-Inference Guardrail**
   - `evaluateRuleAuthoritativeStatus()`, `compareSeasonRuleVersions()`, and `projectSafeRuleView()` verify `safeHttpUrl(url)`, `effectiveDate`, `lastVerifiedAt`, `STALE_VERIFICATION_DAYS` (90 days), `EXPIRING_SOON_DAYS` (75 days), `linkHealth`, `lifecycleStatus`, `conflictsWith`, and season/edition compatibility.
   - No eligibility criterion, filing deadline, fee, or benefit amount is surfaced when a rule is `STALE`, `STALE_LINK`, `CONFLICTING`, `INCOMPLETE`, `UNAVAILABLE`, `UNVERIFIED`, `CHANGED_SUPERSEDED`, `FUTURE_EFFECTIVE`, season-mismatched, or missing for the selected State/UT. Unverified fields display `UNAVAILABLE` and set `humanVerificationRequired = true`.
3. **Informational Guidance vs. Official Submission / Legal Advice**
   - Persistent guardrail banners, classification cards, and printable/exported summaries state that Civic Help Setu provides **informational guidance only** — it does **not** submit claims to PMFBY, State portals, or Revenue offices, does **not** verify official claim status, and does **not** provide legal advice.
4. **Crop-Loss Inventory, Inspection/Notification/Appeal Chronology & Printable Case Summaries**
   - Users can record metadata-only crop-loss plots (`cropLossInventory`), evidence items (`evidenceLedger`), masked application/docket references (`applicationRefs`), and dated milestones (`LOSS_EVENT`, `INTIMATION_72HR`, `REVENUE_PANCHNAMA_REQUEST`, `JOINT_INSPECTION_VISIT`, `CCE_SAMPLE_SURVEY`, `OFFICIAL_NOTICE`, `ASSESSMENT_REPORT_RECEIVED`, `CLAIM_DECISION_OR_RELIEF_SANCTION`, `DISBURSEMENT_OR_PARTIAL_CREDIT`, `OFFICE_RESPONSE`, `DGRC_OR_REVENUE_APPEAL`, `SGRC_OR_CPGRAMS_OR_DLSA_ESCALATION`).
   - `getChronology()` and `buildPrintableCaseSummary()` produce a unified date-sorted chronology and printable / `.md` / `.json` packet labeled `User-Entered (Not Officially Confirmed)`, keeping device-only private notes excluded by default unless explicitly opted in.
5. **Zero-Credential Privacy, Accessibility & Human Review Queue**
   - `validateNoCredentialsOrSensitivePII()` rejects OTPs, passwords, PINs, JWTs, Aadhaar, PAN, Voter ID, Passport, phone numbers, emails, IFSC codes, bank account numbers, KCC/loan IDs, exact GPS coordinates, and raw base64 document blobs. Zero `<input type="file">` fields exist.
   - Browser persistence requires explicit opt-in consent via `sensitiveStorageGuardService.js` and supports corrupted-draft recovery and full purge on consent withdrawal.
   - Supports `en`, `hi`, `bn`, `ta`, Plain-Language Mode, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), print CSS, and text-first Low-Bandwidth Mode.
   - The Human Correction & Source-Verification Queue handles `CORRECTION`, `CONFLICT`, `STALE_SOURCE`, `BROKEN_LINK`, and `MISSING_RULE` submissions with duplicate detection, role gating (`reviewer`, `moderator`, `archivist`, `admin`), mandatory written rationale, and immutable `auditHistory`.

## Maintainer Verification

```bash
npx vitest run src/services/cropLossCompensationService.test.js src/services/cropLossCompensationStorage.test.js src/pages/CropLossCompensationTrackerPage.test.jsx
npx vitest run src/components/RouteMetadata.test.js src/components/Navbar.test.jsx src/utils/routeDiagnosticsMonitor.test.js
npx eslint src/data/cropLossCompensationData.js src/services/cropLossCompensationService.js src/services/cropLossCompensationStorage.js src/pages/CropLossCompensationTrackerPage.jsx src/services/cropLossCompensationService.test.js src/services/cropLossCompensationStorage.test.js src/pages/CropLossCompensationTrackerPage.test.jsx src/App.jsx src/components/Navbar.jsx src/components/RouteMetadata.jsx src/pages/Services.jsx src/services/sensitiveStorageGuardService.js src/utils/diagnostics.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/data/cropLossCompensationData.js src/services/cropLossCompensationService.js src/services/cropLossCompensationStorage.js src/pages/CropLossCompensationTrackerPage.jsx src/App.jsx src/components/Navbar.jsx src/components/RouteMetadata.jsx src/pages/Services.jsx src/services/sensitiveStorageGuardService.js src/utils/diagnostics.js
npm run contracts:check
npm run build
```
