# Public Utility Planned Shutdown Notice Accuracy and Restoration Timeline Monitor (#6125)

## Purpose & Non-Authority Statement
Civic Help Setu is an independent civic-information platform. This workspace helps residents compare **published planned shutdown notices** (electricity, municipal water, piped natural gas) against **official restoration updates**, identify stale/conflicting/superseded/incomplete/unavailable records, keep personal observations strictly separate from official status, prepare evidence checklists, and find jurisdiction-scoped official complaint routes.

This feature **does not**:
- impersonate a government authority, Discom, water board, or gas operator;
- confirm live outage or restoration status;
- submit official complaints without an explicitly supported integration;
- make legal, eligibility, or compensation determinations; or
- expose or request personal documents or credentials.

## Distinction From Existing Services
- `/utility-outage-assistance` focuses on emergency life-safety hazards vs routine outage helpline contacts.
- `/water-interruption-tanker-request-directory` covers water tanker request preparation.
- `/utility-meter-evidence` handles meter readings and estimated bill correction disputes.
- `/planned-shutdown-monitor` (this feature) specifically monitors **planned shutdown notice accuracy vs restoration timelines**, amendment/version history, conflict/duplicate/stale detection, separated authority-level rules, and safe official complaint routing.

## Architecture & Reused Utilities
- **Data catalog:** `src/data/plannedShutdownMonitorData.js`
  - Reuses `UPPCL_DISCOMS` (`src/services/upElectricityOutageService.js`) and `WATER_BOARD_AUTHORITIES` (`src/services/waterMeterDisputeService.js`).
  - Separates rules strictly across `national`, `state`, `district`, `municipal`, and `agency` levels.
  - Labels sample notices with `isIllustrativeFixture: true` so illustrative records are never mistaken for live outage feeds.
- **Domain service:** `src/services/plannedShutdownMonitorService.js`
  - Reuses `validateJurisdiction`, `isOfficialSource`, `safeHttpUrl`, `sanitizePlainText`, `redactSecrets`, `minimizeForExternal`, and `requirePermission`.
  - Validates record completeness, URL safety, timestamp ordering, jurisdiction hierarchy, and zero-PII rules.
  - Detects exact/possible duplicate notices, conflicting overlapping notices, stale verification (>30 days for notices, >90 days for complaint routes/rules), incomplete records, unavailable sources, and superseded versions.
  - Preserves immutable amendment chains via `preserveAmendmentVersion`.
  - Compares planned end times only against official restoration updates (`compareNoticeWithRestoration`); user-entered observations remain strictly separate and labelled `isOfficialStatus: false`.
  - Enforces `plannedShutdown.review` and `plannedShutdown.audit` with append-only redacted change logs via `createPlannedShutdownGovernanceEngine`.
- **Storage helper:** `src/services/plannedShutdownMonitorStorage.js`
  - Registered as `chs_planned_shutdown_monitor_v1` in `src/services/sensitiveStorageGuardService.js` (`consentRequired: true`, `OFFLINE_DRAFT`).
  - Rejects writes without explicit user consent or containing forbidden PII; recovers safely from corrupted JSON; supports immediate clear/reset.
- **Workspace UI:** `src/pages/PlannedShutdownMonitorWorkspace.jsx` & `.css`
  - Mounted at `/planned-shutdown-monitor`, `/utility-shutdown-accuracy`, and `/shutdown-restoration-timeline`.
  - Discoverable via `Navbar.jsx` and `Services.jsx`.
  - Supports responsive layout, skip link, semantic landmarks, keyboard-navigable tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live` status feedback, loading/empty/offline/error-with-retry states, plain-language glossary, multilingual-ready `t()` keys, print styles, and redacted Markdown/JSON exports.

## Data Sources & Verification Freshness Policy
| Level | Source | URL | Freshness Policy |
|---|---|---|---|
| National | Ministry of Power / CEA | https://powermin.gov.in/ | Re-verify every 90 days |
| National | MoHUA / DDWS | https://mohua.gov.in/ | Re-verify every 90 days |
| National | PNGRB | https://www.pngrb.gov.in/ | Re-verify every 90 days |
| National | CPGRAMS (Tier 3 referral) | https://pgportal.gov.in/ | Re-verify every 90 days |
| State | Delhi Power Dept / DERC | https://power.delhi.gov.in, https://www.derc.gov.in | Re-verify every 90 days |
| State | UPPCL / UPERC | https://uppcl.org | Flagged stale (>90d) in catalog until re-verified |
| District | Pune District Portal | https://pune.gov.in/ | Marked partial/guidance only |
| Municipal | DJB, PMC, BWSSB | Official board URLs via `WATER_BOARD_AUTHORITIES` | Re-verify every 90 days |
| Agency | BSES Delhi, IGL | https://www.bsesdelhi.com, https://www.iglonline.net | External utility domain flag shown explicitly |
| Notice records | `ILLUSTRATIVE_SHUTDOWN_NOTICES` | Marked `isIllustrativeFixture: true` | Sample notices flagged stale after 30 days |

No new runtime npm dependencies were added.

## Privacy & Data Minimization
- Never requests passwords, OTPs, bank/IFSC credentials, Aadhaar, PAN, phone numbers, emails, consumer account numbers, or house/flat numbers.
- `hasForbiddenShutdownPII` rejects sensitive inputs before saving observations or drafts.
- `redactShutdownText` sanitizes and redacts sensitive patterns before persistence, audit logging, Markdown export, and JSON export.

## Maintenance & Rollback
- **Re-verifying stale sources:** Update `lastVerifiedAt` and `verificationStatus` only after manually checking the official source URL, recording the reason in the review log.
- **Automated checks:**
  - `npx vitest run src/services/plannedShutdownMonitorService.test.js src/services/plannedShutdownMonitorStorage.test.js src/pages/PlannedShutdownMonitorWorkspace.test.jsx src/services/accessControl.test.js src/utils/diagnostics.test.js`
- **Rollback:** Remove the three route entries from `src/App.jsx`, `src/utils/diagnostics.js`, and `src/components/RouteMetadata.jsx`; remove links from `src/components/Navbar.jsx` and `src/pages/Services.jsx`; remove `plannedShutdown.*` entries from `src/services/accessControl.js` and `chs_planned_shutdown_monitor_v1` from `src/services/sensitiveStorageGuardService.js`.
