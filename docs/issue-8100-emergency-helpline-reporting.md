# Public Emergency Helpline Wrong-Number & Failed-Contact Reporting (`#8100`)

## Overview & Navigation

This feature provides a controlled, privacy-minimised feedback workflow for residents to report emergency and public-service helpline numbers that are:

- **Disconnected or unreachable**
- **Incorrect or reaching the wrong service**
- **Duplicated in the directory**
- **Routed to the wrong jurisdiction**
- **Mismatched on published hours or availability**

Access paths integrated with the existing Civic Help Setu navigation and design system:

- **Route:** `/learn/emergency-helpline-reporting` (auto-discovered by `src/learn/LearnRoutes.jsx` via `src/learn/routes/emergency-helpline-reporting.js`, automatically listed on `/learn`).
- **Global emergency modal link:** `src/components/emergency/EmergencyHelplineModal.jsx` footer links directly to `/learn/emergency-helpline-reporting`.

The baseline dataset in `src/data/emergencyHelplines.js` is read-only and **never mutated**. Public listings stay unchanged until a reviewer verifies an issue against an authoritative HTTPS `.gov.in` or `.nic.in` source.

## Files Added / Modified

**Added:**
- `src/learn/routes/emergency-helpline-reporting.js`
- `src/features/emergencyHelplineReporting/schema.js`
- `src/features/emergencyHelplineReporting/privacy.js`
- `src/features/emergencyHelplineReporting/catalog.js`
- `src/features/emergencyHelplineReporting/storage.js`
- `src/features/emergencyHelplineReporting/reportEngine.js`
- `src/features/emergencyHelplineReporting/ReportingPanels.jsx`
- `src/features/emergencyHelplineReporting/EmergencyHelplineReporting.jsx`
- `src/features/emergencyHelplineReporting/workspace.css`
- `src/features/emergencyHelplineReporting/engineAndPrivacy.test.js`
- `src/features/emergencyHelplineReporting/EmergencyHelplineReporting.test.jsx`
- `src/features/emergencyHelplineReporting/EmergencyHelplineReporting.ssr.test.jsx`
- `docs/issue-8100-emergency-helpline-reporting.md`

**Modified:**
- `src/components/emergency/EmergencyHelplineModal.jsx` (added footer link to `/learn/emergency-helpline-reporting`)

## Architecture & Data Separation

```text
EMERGENCY_HELPLINES (read-only baseline)
  + PROVENANCE_OVERLAY (official source URLs, jurisdictions, dates, uncertainty notes)
  + verifiedCorrections (ONLY entries verified by reviewer against official .gov.in/.nic.in URL)
  --> buildPublicDirectoryView() -> toPublicListingProjection()
      (exposes aggregate openReportCount only; never unverified text, notes, or suggested numbers)

Resident submission
  --> validate shape & reject prototype / mass-assignment / personal keys
  --> detectMaliciousContent() (XSS, unsafe URL schemes, control/BiDi chars)
  --> detectPersonalOrStaffData() (PII, personal phones, emails, OTPs, staff names)
  --> findDuplicateCandidates() (prompts corroborating link instead of silent duplication)
  --> reports[] (isolated queue, status: "submitted") + append-only auditLog[]

Reviewer transition (role-gated state machine)
  submitted -> under_review -> needs_more_evidence | duplicate_of | rejected | verified_correction_staged
  Staging a correction requires:
  - authoritative HTTPS .gov.in / .nic.in URL (no credentials, no lookalike domains)
  - valid non-future verification date within STALE_AFTER_DAYS (90 days)
  - plain-language reviewer note (min 10 chars, no personal/staff data)
  - writes before/after snapshot diff into append-only auditLog[]
```

## Source Ownership & Update Process

- **Owner:** Civic Help Setu Directory Maintainers (volunteer open-source stewards).
- **Baseline source:** `src/data/emergencyHelplines.js` (kept untouched with `verificationStatus: 'needs-review'` to preserve existing invariants).
- **Provenance overlay:** `src/features/emergencyHelplineReporting/catalog.js` (`CATALOG_VERSION: '2026-12-30.1'`).
- **Freshness thresholds:**
  - `fresh`: checked within 45 days
  - `aging`: 46–90 days since last check
  - `stale`: missing verification date, explicitly flagged `stale`, or older than 90 days
  - `unavailable`: no single national authoritative `.gov.in`/`.nic.in` source URL verified
- **Update procedure:**
  1. Check the official `.gov.in` or `.nic.in` source page for the helpline and confirm its jurisdiction scope.
  2. Update `sourceUrl`, `sourceLabel`, `jurisdictionScope`, `lastVerifiedDate` (`YYYY-MM-DD`), `sourceStatus`, and `uncertaintyNote` in `catalog.js`.
  3. Never record a verification date unless the official reference was checked; set `sourceUrl: null` and `sourceStatus: 'unavailable'` when no single authoritative URL exists.
  4. Bump `CATALOG_VERSION` in `schema.js` and re-run automated tests, lint, security lint, and build.

## Privacy, Safety & Abuse Controls

- **No automatic calling:** Phone numbers are displayed as text with manual **Copy number** buttons only. No automatic `tel:` navigation or call scripts exist in this module.
- **No personal staff details:** Rejects labeled staff/officer/operator names and honorific personal names alongside emails, Indian personal mobile numbers, Aadhaar/PAN/Voter ID/Passport patterns, GPS coordinates, OTPs, and tokens. Audit logs record generic role labels only.
- **Malicious input defense:** Blocks `<script>`/`<iframe>`/`<img>`/`<svg>` tags, inline event handlers, `javascript:`/`vbscript:`/`data:`/`file:` URLs, control/BiDi override characters, prototype-pollution keys (`__proto__`, `constructor`, `prototype`), and mass-assignment keys (`role`, `status`, `verified`, `approved`).
- **CSV safety (CWE-1236):** `escapeCsvCell()` neutralizes formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`, including after leading whitespace).
- **URL privacy:** Reuses `stripUrlForSharing()` from `src/utils/dataMinimization.js` to drop query strings and fragments before storing submitted/verified source URLs.
- **Memory-only default:** Local browser storage (`chs_helpline_reports_v1`) is **off by default** and requires explicit opt-in; revoking opt-in or clicking **Clear local data** removes it immediately.

## Official Source Coverage & Known Limitations

- **Client-side prototype:** Reports, staged corrections, and audit logs live in browser memory (or optional localStorage) rather than a shared backend database.
- **Role preview is not authentication:** Switching to `Reviewer (local workflow preview)` demonstrates the review workflow locally; real deployments must enforce reviewer RBAC server-side.
- **Not live call-tested:** Official domain checks on `2026-12-30` confirm online reference sources only; Civic Help Setu does not dial or test live phone routing.
- **Known routing uncertainty:**
  - `1070` is labelled as NDMA in the baseline record, while official sources commonly list `1070` as State Emergency Operations Centres (SEOC) and `1078` as NDMA Control Room — flagged `conflicting` for reviewer verification.
  - `1800-599-0019` (KIRAN) is based on a historical launch announcement and flagged `stale` (with a note to also check MoHFW's Tele-MANAS `14416`).
  - `108` (ambulance) and `1064` (anti-corruption) are operated separately by State/UT agencies with no single national portal — flagged `unavailable`.
  - `1091`, `181`, and `1098` vary in routing/integration by State/UT and are flagged `partial`.
- **No guaranteed timelines:** This tool does not claim any response time or resolution SLA.

## Verification Commands

```bash
npx vitest run src/features/emergencyHelplineReporting/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyHelplineReporting src/learn/routes/emergency-helpline-reporting.js src/components/emergency/EmergencyHelplineModal.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyHelplineReporting src/learn/routes/emergency-helpline-reporting.js src/components/emergency/EmergencyHelplineModal.jsx
npm run build
```
