# Rural Public Works Social Audit Document Explorer (Issue #7494)

**Route:** `/learn/rural-public-works-social-audit-document-explorer`  
**Registration:** Auto-discovered via `src/learn/routes/rural-public-works-social-audit-document-explorer.js` (no changes to `src/App.jsx`).

## Overview

The Rural Public Works Social Audit Document Explorer helps citizens trace public-works social audit records across rural governance schemes (`MGNREGA`, `PMGSY`, `15th FC / GPDP`, and `SBM-G`), inspect cross-document discrepancies, verify official source freshness, understand jurisdiction variations and authority ownership, and keep unverified community observations strictly separated from official catalog references.

> **Informational Guide Only:** This module uses **illustrative sample packets** with masked work references — never live government records, audit verdicts, or legal advice. Uncertain rules or unavailable records are explicitly labeled instead of being presented as confirmed facts.

## Architecture & Module Map

All files live in two self-contained locations:

- `src/learn/routes/rural-public-works-social-audit-document-explorer.js` — auto-discovered Learn route descriptor.
- `src/features/ruralPublicWorksSocialAuditExplorer/`
  - `schema.js` — enums, freshness thresholds (`90` days aging / `180` days stale), provenance labels, review states, and validators.
  - `privacy.js` — allowlisted HTTPS-only `.gov.in` / `.nic.in` URL validation, PII/credential/job-card/GPS/labeled-name redaction, masked work reference validator, CWE-1236 CSV formula neutralization, and control-character scrubbing.
  - `catalog.js` — configurable schemes, 9 audit document types, 5-stage workflow, 5-tier authority matrix, 8 representative state/UT jurisdictions plus explicit `OTHER` unverified fallback, 9 official sources covering all 6 quality states, 6 illustrative document packets, verified escalation links, and plain-language glossary.
  - `engine.js` — pure deterministic freshness evaluator, catalog integrity auditor, jurisdiction resolver, workflow/authority builder, cross-document conflict detector, packet query engine (excluding community reports), segregated community-report builder, source-correction draft builder, and JSON/CSV exporters.
  - `storage.js` — local-only persistence (`localStorage` with in-memory fallback) using three separate keys (`checklist`, `community-unverified`, `correction-drafts`), corruption recovery, and one-click wipe.
  - `translations.js` — English (`en`) and Hindi (`hi`) UI copy.
  - `ExplorerPanels.jsx` & `RuralPublicWorksSocialAuditExplorer.jsx` — accessible, responsive 6-tab workspace using shared `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — scoped `.rpwsa-*` styling with focus rings, responsive breakpoints, `prefers-reduced-motion`, and print stylesheet.
  - `privacyAndSchema.test.js`, `engine.test.js`, `RuralPublicWorksSocialAuditExplorer.test.jsx`, `RuralPublicWorksSocialAuditExplorer.ssr.test.jsx` — unit, integration, accessibility/interaction, and SSR tests.

## Configurable Workflow & Cross-Document Checks

1. **Pre-Audit Document Disclosure** (`gram_panchayat`) — Gram Sabha resolution, Technical Sanction (AS/TS).
2. **Execution Records & Field Check** (`block`) — Muster roll summary, Measurement Book (MB) extract, material bills, asset stage photo summary.
3. **Gram Sabha Public Readout** (`state`) — Social audit report & readout minutes.
4. **Action Taken Report (ATR) & Rectification** (`district`) — ATR and recovery documentation.
5. **Independent Closure or Grievance Escalation** (`central`) — AuditOnline observation memo, RTI, Ombudsperson, CPGRAMS.

Deterministic discrepancy checks in `detectPacketConflicts()` flag:
- Billed expenditure exceeding Technical Sanction ceiling (`high`).
- Billed expenditure exceeding published MB extract value (`high`).
- Expenditure listed with no published MB amount (`medium`).
- Muster roll / bill dates before sanctioned start or after sanctioned end (`medium`).
- Work marked completed with no recorded Gram Sabha readout (`medium`).
- Missing or unavailable mandatory scheme documents (`low`).
- Document snapshots older than `180` days (`low`).

All flags are framed as **review items**, never declarations of fraud or legal guilt.

## Data Separation & Privacy Safeguards

- **Strict segregation:** Unverified community observations are stored under a separate key (`chs:rpwsa:community-unverified:v1`), rendered in a separate amber tab (`Community Reports (Unverified)`), never merged into official catalog counts, and have `provenance: 'community_unverified'`, `reviewState: 'unverified_community_report'`, and `isOfficialFact: false` pinned both on creation and on every read from storage.
- **Data minimisation:** Automatic local redaction strips Aadhaar-like 12-digit numbers, PAN, phone numbers, email, UPI IDs, IFSC codes, bank account numbers, raw MGNREGA job-card numbers, 5+ decimal GPS coordinates, OTP/passwords/tokens, and labeled private/official names.
- **Safe exports:** CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`). JSON exports preserve explicit `isOfficialFact: false` separation.
- **Local-only:** No network requests or server uploads are performed.

## Freshness Policy & Known Limitations

- `verified`: Verified within `90` days on an allowlisted HTTPS `.gov.in` / `.nic.in` host.
- `aging`: `91–180` days since last verification.
- `stale`: `>180` days since last verification.
- `incomplete`: Missing metadata, partial disclosure, or non-allowlisted/invalid URL.
- `conflicting`: Discrepancies reported across official portals.
- `unavailable`: No verified public portal URL exists (e.g., uniform MB scan archive).

**Limitations:** This explorer does not fetch live APIs from government portals. Representative state entries (`TN`, `KA`, `TG`, `JH`, `KL`, `OD`, `RJ`, `MH`) vary in verification age; all other states/UTs resolve to `OTHER` (unverified fallback).

## Manual Verification Instructions

1. Start the dev server (`npm run dev`) and open `/learn/rural-public-works-social-audit-document-explorer`.
2. **Document Explorer tab:** Filter by `Discrepancies only`, search for a missing term to verify the empty state, reset filters, and click `Inspect documents` on `RJ-PW-2026-***27` to inspect financial comparison and conflict notes.
3. **Workflow & Authorities tab:** Select `Other State / UT (Unverified Fallback)` and confirm the unverified warning banner appears. Switch schemes (`MGNREGA`, `PMGSY`, `15th FC / GPDP`, `SBM-G`) and verify stage document lists update.
4. **Checklists & Print tab:** Tick two document types, refresh the page to confirm local persistence, toggle `Compact Print View`, and preview print layout.
5. **Sources & Freshness tab:** Confirm all 6 statuses render with text + symbol badges. Submit an invalid URL (`https://example.com`) to verify rejection, then save a draft using an official HTTPS URL.
6. **Community Reports (Unverified) tab:** Enter text containing a phone number or `Beneficiary: Name`, confirm the live auto-redaction notice appears, save it, verify `[REDACTED-*]` markers, then switch back to Document Explorer to confirm official counts remain unchanged and the segregation chip displays.
7. **Accessibility & i18n:** Navigate the tablist using `ArrowLeft`/`ArrowRight`/`Home`/`End`, switch between English and हिन्दी, and click `Clear Local Data` to wipe saved entries.
8. **Escalation & Glossary tab:** Verify internal links resolve cleanly and external links point only to HTTPS `.gov.in` / `.nic.in` portals with `rel="noopener noreferrer"`.
