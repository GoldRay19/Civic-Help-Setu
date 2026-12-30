# Issue #6925: Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor

## Overview & Scope

Issue #6925 enhances the shared jurisdiction-aware street lighting workflow (`src/features/streetLightingWardSla/`) and registers a dedicated International Support topic (`street-lighting-failure-sla-monitor-6925`) alongside the restored Learn route (`/learn/street-lighting-ward-sla`).

This tool is an **information and navigation aid only**. It is **not** a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome. Civic Help Setu does not submit complaints, certify electrical repairs, or approve government actions.

## Guided Resident Workflow

1. **Locate & decide (`step 0`)**:
   - Select the maintaining authority area from the loaded catalogue (reflecting central, state, district, and local-body differences).
   - Expand **"Compare central, state, district and local-body roles"** to inspect authority levels across the catalogue.
   - Complete the **asset ownership decision check** (`Confirmed` vs `Unsure — show verification guidance first`).
   - Enter a coarse public ward or zone code (max 8 uppercase letters, digits, or hyphens; 5+ consecutive digits and personal identifiers rejected) and pick one of the 9 schematic ward cells.
   - Select the observed fault. Selecting **`Damaged pole or exposed wiring`** triggers an immediate hazard safety warning to stay clear and contact local emergency services.
2. **Prepare & record (`step 1`)**:
   - Complete the private, in-memory **document preparation checklist** tailored to the selected jurisdiction and fault (no file uploads or personal data fields).
   - Record dated events in Indian Standard Time (`IST`) with matching evidence types (`Observed outage`, `Complaint acknowledged`, `Inspection reported`, `Repair reported`, `Lighting observed working`).
   - Inspection and repair stages require an earlier `Complaint acknowledged` event backed by a complaint receipt; removing an acknowledgement is blocked while dependent events remain.
3. **Review & escalate (`step 2`)**:
   - Review the schematic ward observation map, latest stage, and elapsed repair target comparison (calculated only for single light faults in jurisdictions with a verified standing target).
   - Review **safe escalation options** grounded in checked official publications for the selected authority, or a verify-first notice when any source is not `Checked`.
   - Expand **"What each process stage means"** for plain-language status explanations.
   - Download a plain-text private preparation plan containing only ward/cell selections, static checklist ticks, IST event timestamps, status labels, verified source citations, and disclaimers.

## Jurisdiction Coverage

| Area | Level | Authority | Geography | Published Target Note |
| --- | --- | --- | --- | --- |
| Mumbai | Local body | Brihanmumbai Municipal Corporation | Mumbai, Maharashtra (BMC limits) | 24 hours after complaint (FAQ, single pole; confirm locally) |
| Chennai | Local body | Greater Chennai Corporation | Chennai, Tamil Nadu (GCC limits) | No standing SLA indexed (48-hour inspection instruction noted in release 800) |
| Kuzhuppilly | District / local | Kuzhuppilly Grama Panchayat | Kuzhuppilly Grama Panchayat, Kerala | No repair target verified here |
| Delhi | State / regulated utility | Delhi electricity distribution licensee for the asset | Delhi (licensee-maintained streetlight areas) | 72 hours (Citizen Charter, licensee-maintained; confirm rules) |
| India (national) | Central guidance | Local asset owner to be confirmed | India (programme context; local owner varies) | No national repair target assumed |

## Data Flow & Privacy Safeguards

- **Static bundled catalogue**: `src/features/streetLightingWardSla/catalog.js` holds public authority metadata, rule versions, verification dates, official URLs, escalation steps, and static checklist templates. No backend calls are made.
- **In-memory state only**: Ward codes, schematic cells, ownership checks, checklist ticks, and IST events exist solely in React component state and are cleared on reset, authority/ward change (saved cells), or page reload. Nothing is written to `localStorage` or `sessionStorage`.
- **Minimal collection**: No GPS coordinates, street addresses, photos, files, names, phone numbers, email addresses, or free-text allegations are accepted. `validWard()` rejects strings longer than 8 characters, spaces, emails, and 5+ consecutive digits.
- **Safe exports**: `plan()` re-filters `preparedDocs` against the static checklist allowlist so arbitrary user values cannot enter downloaded summaries. Downloaded files remain on the user's device to manage or delete.
- **Offline behavior**: Loaded guidance remains usable offline with an explicit offline status notice. External source links require connectivity.

## Source Maintenance

Each source entry is evaluated by `sourceState()` in `src/features/streetLightingWardSla/monitor.js`:

- **`Checked`**: HTTPS URL with no credentials/port, hostname in `allowedHosts`, non-empty `title`/`version`/`note`, valid ISO verification date (`checked`), and verified within the last **90 days** (editorial review window).
- **`Outdated`**: Verification date older than 90 days. Target comparisons and outbound links are withheld until re-verified.
- **`Incomplete`**: Missing metadata, invalid date, non-HTTPS URL, or host outside `allowedHosts`.
- **`Conflicting`**: Marked `conflicting`/`superseded` or given a future verification date.
- **`Unavailable`**: Marked `unavailable` or missing record.

When updating or adding a jurisdiction source:

1. Verify the authority, geography, rule version, current procedure, and repair target against the primary official publication.
2. Update `checked` only after manual verification.
3. Add new official domains to `allowedHosts` in `src/features/streetLightingWardSla/monitor.js` only after confirming ownership.
4. Keep `escalationSteps` and `documentChecklist` strictly aligned with the verified source notes.
5. Add or update tests covering the new jurisdiction, source freshness states, and privacy safeguards.

## Correction Reporting

Report broken official links, outdated targets, or inaccurate jurisdiction guidance through the public [Incorrect Information Report](https://github.com/GoldRay19/Civic-Help-Setu/issues/new?template=incorrect_information.md) template. Include the area, source title, and rule version — **omit personal details, phone numbers, addresses, and complaint receipt numbers** because GitHub issues are public.

## Verification Commands

```sh
npx vitest run src/features/streetLightingWardSla src/data/international-support/issue-6925-street-lighting-failure-sla-monitor.test.jsx src/data/international-support/issue-6865-street-lighting-failure-sla-monitor.test.jsx src/data/international-support/issue-6905-street-lighting-failure-sla-monitor.test.jsx src/pages/InternationalSupportHub.test.jsx src/learn/LearnRoutes.test.jsx
npx eslint src/features/streetLightingWardSla src/learn/routes/street-lighting-ward-sla.js src/data/international-support/issue-6925-street-lighting-failure-sla-monitor.js src/data/international-support/issue-6925-street-lighting-failure-sla-monitor.test.jsx
npm run build
```
