# Public University Research Ethics Committee Submission & Amendment Guide

Issue: `#6216`  
Route: `/learn/public-university-research-ethics-guide`  
Registry File: `src/learn/routes/public-university-research-ethics-guide.js`  
Feature Directory: `src/features/researchEthicsGuide/`

## Overview

This university-configurable guide helps research applicants prepare for ethics committee review across four strictly separated workflows:

1. **Initial Review**
2. **Protocol Amendment**
3. **Continuing Review / Renewal**
4. **Adverse-Event / Protocol Deviation Reporting**

It explains common submission stages without presenting any single institution's rules as universal, highlights that **written approval (or documented exemption determination) must be obtained before regulated research activities begin**, links vulnerable-participant guidance, provides plain-language checklists and a terminology glossary, and offers a **local-only, privacy-safe** tracker for application references, document version names, and submission milestones.

This tool is **not** an ethics committee approval, legal determination, or official university portal.

## Configuration (Institution-Specific Templates)

Templates live in `INSTITUTION_TEMPLATES` inside `src/features/researchEthicsGuide/catalog.js`. Every bundled template is marked `isIllustrativeTemplate: true` and `recordKind: 'illustrative_template'`.

Users can also enter their own university name, committee name, jurisdiction, and official `http://` or `https://` policy URL locally in the browser using the **Configure custom institution** editor. Custom configuration is validated by `validateInstitutionConfig()` (URL safety via `safeHttpUrl`, plain-text sanitization via `sanitizePlainText`, and privacy screening via `detectSensitiveResearchData`).

### Official Meeting Calendar Gate

No committee meeting calendar dates are fabricated or bundled. `evaluateMeetingCalendar()` hides meeting dates unless all of the following hold:

- `calendar.status === 'officially_published'`
- `calendar.sourceUrl` is a valid `http://` or `https://` URL without embedded credentials
- `calendar.sessions` contains at least one entry with a valid strict ISO `YYYY-MM-DD` `meetingDate` (and optional valid `submissionCutoff`)

When a published calendar's `lastVerifiedDate` is missing, in the future, or older than 180 days, dates are surfaced with an explicit **stale** warning so users re-verify before relying on cutoff dates.

## Data Provenance & Explicit Metadata Fields

Authoritative public source pointers (`AUTHORITATIVE_SOURCES`) are kept strictly separate from editorial explanations (`COMMON_SUBMISSION_STAGES`, `DOCUMENT_CHECKLISTS`, `QUERY_RESPONSE_GUIDE`, `ETHICS_GLOSSARY`) and illustrative institution templates (`INSTITUTION_TEMPLATES`).

Every source record carries explicit fields:

| Field | Purpose |
| --- | --- |
| `id` | Stable identifier used for lineage and supersession links |
| `title` / `issuingAuthority` | Official document or portal name and issuing body |
| `jurisdiction` | Explicit geographic/regulatory scope (never implicit) |
| `sourceUrl` | Validated `http(s)` URL, or `null` when `recordStatus === 'unavailable'` |
| `effectiveDate` | Strict `YYYY-MM-DD` date or `null` when no universal date applies |
| `publicationDate` | Strict `YYYY-MM-DD` date or `null` |
| `lastVerifiedDate` | Strict `YYYY-MM-DD` date of last human verification |
| `version` | Edition or snapshot label |
| `recordStatus` | `active`, `stale`, `superseded`, `unavailable`, or `conflicting` |
| `supersedesId` / `supersededById` | Explicit replacement lineage for corrected or superseded records |
| `correctionNote` | Explanation shown prominently when a record is stale, superseded, or unavailable |

### Current Authoritative Reference Pointers

- ICMR Bioethics Portal (`https://ethics.ncdirindia.org/`)
- Indian Council of Medical Research (`https://www.icmr.gov.in/`)
- Department of Health Research (`https://dhr.gov.in/`)
- University Grants Commission (`https://www.ugc.gov.in/`)
- Central Drugs Standard Control Organisation (`https://cdsco.gov.in/`)
- U.S. Office for Human Research Protections (`https://www.hhs.gov/ohrp/`)

No unverified phone numbers, email addresses, approval durations, fee schedules, or committee member names are included.

## Handling Stale, Superseded, Conflicting, and Unavailable Sources

- **Loading**: Announces loading state via `role="status"` and `aria-live="polite"`.
- **Empty**: Displays a neutral recovery notice when zero records match or are returned.
- **Error**: Shows an alert banner with a **Retry source retrieval** button and guidance to use official university portals directly.
- **Stale**: Any record whose `lastVerifiedDate` exceeds `DEFAULT_STALE_THRESHOLD_DAYS` (180 days) relative to the reference date is flagged `stale` (`days === 180` remains `current`; `days > 180` is `stale`).
- **Superseded**: Historical records (e.g., `icmr-legacy-2006-pointer`) stay visible in policy history with an explicit badge and replacement pointer (`icmr-bioethics-portal`) rather than silently appearing current.
- **Conflicting**: `detectSourceConflicts()` flags broken supersession links, circular supersession, duplicate active records with conflicting version/effective dates, and `lastVerifiedDate < publicationDate`.
- **Unavailable**: Records lacking a verified URL remain clearly labeled `unavailable` with recovery steps to check the university's official notice board.

## Privacy Safeguards

- Nothing entered in the guide is transmitted to a server. State is saved locally in `localStorage` under `civic_research_ethics_guide_v1_workspace` (with an automatic in-memory fallback for SSR or restricted browsers).
- `detectSensitiveResearchData()` screens applicant-entered application references, document version entries, milestones, and custom institution fields for patterns resembling emails, 10+ digit phone numbers, 12-digit national IDs, PAN codes, participant/patient identifier cues (`patient name`, `participant name`, `DOB`, `UHID`, `MRN`), and sensitive medical/research keywords.
- `storage.js` pauses local persistence if flagged sensitive text is detected in user-editable strings.
- `buildSafeExportPayload()` strips flagged fields, sanitizes URLs, and stamps `containsParticipantData: false`.
- Users can clear all local workspace state at any time using **Clear local tracker**.

## Manual Review Responsibilities & Source Updates

Maintainers updating `src/features/researchEthicsGuide/catalog.js` should:

1. Verify every `sourceUrl` resolves to the official issuing authority over HTTPS.
2. Check whether newer guideline editions, addenda, or regulatory circulars supersede existing records.
3. Update `effectiveDate`, `publicationDate`, `lastVerifiedDate` (strict `YYYY-MM-DD`), and `version` only after direct inspection.
4. When retiring an entry, do **not** overwrite history silently: set `recordStatus: 'superseded'`, link `supersededById` to the replacement entry, add a `correctionNote`, and append an entry to `POLICY_VERSION_HISTORY`.
5. Review `CATALOG_REFERENCE_DATE` and `CATALOG_VERSION` when publishing a verified catalog update.
6. Confirm zero participant data, fabricated contact details, or unverified meeting calendars are introduced.

## Verification Commands

```bash
npx vitest run src/features/researchEthicsGuide/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/researchEthicsGuide/ src/learn/routes/public-university-research-ethics-guide.js
npm run lint:security
npm run build
```
