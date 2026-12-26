# University Affiliated College Recognition and Course Intake Change Monitor

Issue: #6234  
Routes: `/university-affiliation-monitor`, `/college-recognition-monitor`, `/services/university-affiliation-monitor`

## Purpose & Disclaimer

This workspace helps prospective students, parents, and reviewers inspect university affiliation status, course recognition, approved intake changes, order publication dates, effective academic sessions, historical amendments, and source freshness.

All listings are **informational only** and do **not** replace direct written confirmation from the affiliating university, UGC, AICTE, or the applicable statutory regulator.

## Data Provenance & Separation

The dataset in [`src/data/affiliationIntakeMonitorData.js`](../src/data/affiliationIntakeMonitorData.js) strictly separates two classes of records:

1. **`AUTHORITATIVE_AFFILIATION_SOURCES`** — Verified official HTTPS portal roots (`UGC`, `AISHE`, `AICTE`, `NAAC`, `University of Delhi`, `University of Mumbai`). Every entry carries explicit `jurisdiction`, `authorityLevel`, `canonicalUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `version`, and `scopeNote`. No invented circulars, phone numbers, emails, fees, or legal outcomes are stored.
2. **`MONITORED_INSTITUTIONS`** — Structural demonstration records marked with `dataOrigin: 'illustrative-fixture'` and `officialStatusConfirmed: false`. They use fictional names and RFC 2606 `.example.org` order links to demonstrate renamed colleges, merged campuses, provisional vs. final recognition, mid-session amendments, missing renewal orders, conflicting public listings, stale verification dates, and broken institutional links without misrepresenting any real college.

## Key Files

| File | Responsibility |
| --- | --- |
| `src/data/affiliationIntakeMonitorData.js` | Schema constants, authoritative portal list, illustrative fixture records, student pre-admission checklist |
| `src/services/affiliationIntakeMonitorService.js` | Validation, JSON feed parsing/merging, freshness & link health checks, editorial flag detection, filtering (including aliases/former names/merged units), course deltas, version diffs, correction draft validation & PII guard |
| `src/pages/AffiliationIntakeMonitorPage.jsx` | Accessible, responsive React workspace with loading, empty, error, stale-data, and unavailable-source states |
| `src/pages/AffiliationIntakeMonitorPage.css` | Theme-aware responsive styles, mobile filter toggle, horizontal scroll table container, strong focus outlines |
| `src/services/affiliationIntakeMonitorService.test.js` | Unit tests for validation, parsing, filtering, date boundaries, renames, merges, mid-session orders, and jurisdiction behavior |
| `src/pages/AffiliationIntakeMonitorPage.test.jsx` | Integration tests for main student journey, editorial flags, checklist, correction workflow, failed retrieval, unavailable source, and amended feeds |

## Editorial Review Workflow

The service (`detectEditorialFlags`) automatically flags records requiring maintainer review:

- **`provisional-not-final`**: Provisional affiliation is always displayed separately from final recognition.
- **`missing-renewal-order`**: Triggered when `affiliationStatus === 'renewal-pending'` or `affiliationPeriodEnd` is earlier than the current reference date.
- **`conflicting-public-listing`**: Triggered when an institution brochure or third-party listing disagrees with the official order intake or status.
- **`stale-verification`**: Triggered when `lastVerifiedAt` is older than `AFFILIATION_SOURCE_REVIEW_DAYS` (180 days), missing, invalid, or future-dated.
- **`broken-institutional-link`**: Triggered when automated or manual link checks return `broken` (4xx/5xx) or `timeout`.
- **`mid-session-order`**: Triggered when `isMidSession === true` or the order's `effectiveDate` falls outside the typical May–July academic opening window.
- **`renamed-institution` / `merged-campus`**: Retains former names, aliases, and prior merged campus IDs so historical searches resolve cleanly.

## How Maintainers Update Sources & Orders

1. **Adding or updating an official portal (`AUTHORITATIVE_AFFILIATION_SOURCES`)**:
   - Confirm the portal URL uses `https://` and resolves cleanly.
   - Bump `version`, append a dated entry to `changeHistory`, and update `lastVerifiedAt` (`YYYY-MM-DD`).
   - Run `npx vitest run src/services/affiliationIntakeMonitorService.test.js` to confirm zero schema errors.
2. **Ingesting real university affiliation orders**:
   - Format records against `university-affiliation-monitor/v1` (see `validateInstitutionRecord`).
   - Never copy personal phone numbers, email addresses, Aadhaar numbers, student roll numbers, or credentials into public records.
   - Pass incoming JSON payloads through `parseAffiliationOrderFeed(payload, { sources, existing })`, which rejects malformed or non-HTTPS rows and merges amended records by keeping the highest `version` (or newest `lastVerifiedAt` on version ties).
   - Record every rename under `formerNames` and keep old names inside `aliases`. Record campus consolidations inside `mergedFrom`.
   - When an order amends intake mid-session, set `isMidSession: true` and append a new `versionHistory` entry rather than overwriting historical state.
3. **Handling correction requests**:
   - The client-side correction form prepares an **unsent, redacted local draft** requiring an HTTPS official source link.
   - Before promoting a correction into the dataset, a maintainer must independently open the cited official order, confirm publication date, effective date, campus scope, and academic session, increment `version`, and log the update in `versionHistory`.

## Privacy & Security Guardrails

- Public records and correction drafts reject PII (Aadhaar, PAN, phone, email, OTP/passwords, student roll/enrollment numbers) using `containsSensitivePII`, `redactSensitiveText`, and `minimizeForExternal`.
- All canonical portal URLs, order URLs, and correction evidence links enforce HTTPS.
- The page renders no raw HTML (`dangerouslySetInnerHTML` is unused) and passes `npm run lint:security`.
