# PDS Weighing Scale Verification and Complaint Tracker (#6122)

## 1. Repository Audit & Non-Duplication
Before adding this module, related pages in Civic Help Setu were inspected and left untouched:
- `/pds-shops` (`src/pages/FairPriceShopBoard.jsx`) — Fair Price Shop directory & static ONORC board.
- `/pds-epos-case-builder` (`src/pages/PdsEposCaseBuilderPage.jsx`) — ePoS biometric/authentication failure and ration denial case builder.
- `/nfsa-ration-workspace` (`src/pages/NfsaRationWorkspace.jsx`) — NFSA quota deficit and biometric exception logger.
- `/pds-inspection-disclosure` (`src/pages/PdsInspectionDisclosureViewer.jsx`) — Level-2 inspection & stock disclosure checklist.
- `/weighbridge-calibration-guide` (`src/pages/WeighbridgeCalibrationWorkspace.jsx`) — roadside/truck weighbridge (Dharmakanta) and general market scales.

**Distinct capability added:** A Fair Price Shop (ration shop) weighing-scale verification and complaint preparation tracker separating Legal Metrology scale stamping/verification duties from State Food & Civil Supplies ration distribution grievances, with strict jurisdiction tiers, source freshness/conflict/amendment governance, user-entered vs. official status separation, consent-gated draft recovery, printable summary, and RBAC-gated review logs.

## 2. Routes & Navigation Discovery
- Primary route: `/pds-weighing-scale-tracker`
- Aliases: `/ration-scale-verification`, `/fps-scale-complaint-tracker`
- Registered in `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, and `src/utils/diagnostics.js`.

## 3. Data Model, Provenance & Freshness
- Catalog: `src/data/pdsWeighingScaleData.js` (`pds-weighing-scale-sources/v1`, workspace schema `pds-weighing-scale/v1`).
- Every source record tracks: `issuingAuthority`, `jurisdictionLevel`, `jurisdiction`, `url` (HTTPS only, or empty when explicitly `unavailable`), `publicationDate` / `effectiveDate` (`null` when not verified from a primary notification), `lastVerifiedAt`, `reviewIntervalDays`, `verificationStatus`, `provenance`, `recordVersion`, and `amendmentHistory`.
- Separate jurisdiction tiers: `national`, `state`, `district`, `municipal`, `agency`.
- Explicit status flags: `verified`, `stale`, `superseded`, `conflicting`, `incomplete`, `unavailable`, `unverified`.
- Reuses verified HTTPS government portals already audited in this repository (`consumeraffairs.gov.in`, `nfsa.gov.in`, `dfpd.gov.in`, `consumerhelpline.gov.in`, `pgportal.gov.in`, `rtionline.gov.in`, `weights.delhi.gov.in`, `nfs.delhi.gov.in`, `mahafood.gov.in`, `grievances.maharashtra.gov.in`, `legalmetrology.karnataka.gov.in`, `ahara.karnataka.gov.in`, `fcs.up.gov.in`, `up.gov.in`, `epos.bihar.gov.in`, `tnpds.gov.in`, `edaakhil.nic.in`, `mohua.gov.in`, `nabl-india.org`).

## 4. Privacy, Permissions & Auditability
- **No PII or credentials collected:** Sensitive pattern checks block/redact emails, phones, Aadhaar-like numbers, PAN, IFSC, bank accounts, OTPs/passwords/PINs, JWTs, and full ration card numbers via `src/utils/dataMinimization.js` and `src/services/pdsWeighingScaleService.js`.
- **Consent-gated storage:** Registered as `chs_pds_weighing_scale_v1` in `STORAGE_INVENTORY_ALLOWLIST` with `consentRequired: true`, schema migration, rollback snapshot, clear/reset, and leak-guard checks.
- **Permissions:** Public source review decisions require `pdsWeighingScale.review` (`admin` role in `src/services/accessControl.js`) and a mandatory reviewer note (>= 8 chars). Audit viewing is registered under `pdsWeighingScale.audit`.
- **Auditable change history:** Pure-JS FNV-1a hash chain verified by `verifyChangeLogIntegrity()`.
- **User vs. Official separation:** Chronology items are permanently tagged `user_entered` and labelled *"User-entered — not official status"*.

## 5. Accessibility, Multilingual & Low-Bandwidth Support
- Skip link, semantic landmarks, keyboard-navigable tablist (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"` status updates, explicit `<label htmlFor>`, high-contrast `:focus-visible` outlines, print stylesheet (`@media print`), and low-bandwidth toggle.
- Loading, empty, offline, retry, and error states included.
- UI strings prepared in `en`, `hi`, `bn`, and `ta` locale files alongside `UntranslatedBadge` noting official source text remains in English.

## 6. Known Limitations
- Does not submit complaints to any government portal or claim live verification status.
- Client-side `reviewPublicSourceRecord` enforces RBAC via `accessControl.js` in memory; shared multi-user persistence requires a backend API if deployed across multiple reviewers.
- Receipt-vs-scale arithmetic is advisory only; only an authorised Legal Metrology Inspector using certified test weights can determine Maximum Permissible Error (MPE) compliance.
- Deep gazette PDF publication/effective dates remain `null` until archived primary notifications are verified.

## 7. Manual QA Checklist
1. Open `/pds-weighing-scale-tracker` and verify the non-government disclaimer and progress bar render cleanly.
2. Enter receipt vs. scale readings (`5` vs `4.8`) and confirm advisory arithmetic and MPE caveat appear.
3. Navigate tabs using arrow keys and confirm all 5 jurisdiction tiers are separated and stale/conflicting/incomplete/unavailable badges display.
4. Add a chronology entry, verify duplicate and PII rejection, and confirm `User-entered — not official status` label appears.
5. Open Tab 4, confirm copy/download is blocked until review checkbox is ticked, and verify print preview hides toolbars.
6. Check `360px`, `768px`, and `1280px` viewports and toggle low-bandwidth mode.
