# Inland Waterway Terminal Facility and Cargo Service Notice Directory (#6225)

## 1. Purpose and Scope
This directory provides a verified, source-linked public reference of inland waterway terminals, facility notices, seasonal operating windows, official tariff schedule links, glossary terminology, and structured service enquiry preparation for citizens and small businesses.

Routes:
- `/inland-waterways`
- `/waterway-terminals`
- `/waterway-notices`

API base path:
- `/api/inland-waterway`

## 2. Data Provenance & Authoritative Sources
Every substantive government-facing entry must carry:
- `jurisdiction` (state or national scope)
- `officialSourceUrl` (HTTPS on an allowlisted authoritative domain such as `iwai.nic.in`, `iwai.gov.in`, `shipmin.gov.in`, `iwtdirectorate.assam.gov.in`, `swtd.kerala.gov.in`, `transport.wb.gov.in`, or `morth.nic.in`)
- `publicationDate`
- `effectiveDate`
- `lastVerifiedDate`
- `reviewIntervalDays`
- `missingFields` (explicitly naming any details omitted from the public extract)

No government rules, berth availability, rupee tariff rates, legal outcomes, phone numbers, or emails are invented or hardcoded. Missing or unverified details are surfaced openly with recovery links to the responsible authority portal.

## 3. Service Separation & Official Cargo Listing Rule
- **Passenger services** and **cargo handling facilities** are rendered and filtered separately so commuters and freight users never confuse boarding ghats with cargo berths.
- Cargo categories and handling services are exposed in verified filters and displays **only** when `cargoFacilities.officiallyListed === true`. Unverified cargo lists are withheld and flagged for editorial review.
- Multi-agency terminals explicitly list each operating authority, level (`central`, `state`, `port_terminal`, `district`), role, and official portal URL.

## 4. Restricted Navigation, Security & Privacy Policy
- Public records and user-submitted flags/enquiries pass through `detectRestrictedNavigationDetails` to block defence/naval exclusion zones, classified bathymetry/hydrographic charts, security patrol schedules/vulnerabilities, and encrypted radio/transponder details.
- Personal/sensitive information (Aadhaar, PAN, Indian phone numbers, emails, IFSC, bank account numbers) is rejected by `hasForbiddenWaterwayPII` before saving locally, submitting flags, or storing private drafts.
- Local browser persistence (`chs_inland_waterway_v1`) is registered in `STORAGE_INVENTORY_ALLOWLIST`, gated by explicit user consent, and isolated per account bucket (`user:<actorId>` vs `guest`).

## 5. Editorial Review Responsibilities & Maintenance Expectations
| Authority Level | Default Review Interval | Responsible Editorial Action |
|---|---|---|
| Central (`iwai.nic.in`, `shipmin.gov.in`) | 90–180 days | Re-check national waterway circulars, dredging advisories, and tariff notifications |
| State Directorate (`assam`, `kerala`, `wb`) | 60–90 days | Confirm ferry ghat timetables, seasonal monsoon suspensions, and state coordination roles |
| Port / Terminal Operator | 60 days | Verify cargo category listings and berth notices |
| District / Local Office | 30 days | Check short-term closures and local notices |

Review workflow:
1. **Stale records**: When `referenceDate - lastVerifiedDate > reviewIntervalDays`, the directory automatically marks the record `stale` and displays a warning banner/badge.
2. **Conflicting schedules**: Duplicate/inverted seasonal windows, overlapping active closures, or user-submitted conflict flags mark records for editorial review.
3. **Approval gate**: Reviewers/admins (`inlandWaterway.review` permission) cannot approve a record with unresolved conflicts or a missing valid official HTTPS URL (`409 Conflict`).
4. **Notice lifecycle**: Notices maintain `updatesTimeline` entries tracking `published`, `amended`, `superseded`, `cancelled`, and `flagged_for_review` transitions, linking `supersedesNoticeId` and `supersededByNoticeId`.
5. **Audit log**: Moderation transitions append immutable hash-chained entries accessible only to authorized reviewers (`inlandWaterway.audit`).

## 6. How Maintainers Update Sources Safely
1. Update `OFFICIAL_SOURCES`, `WATERWAY_TERMINALS`, or `FACILITY_NOTICES` in `src/data/inlandWaterwayData.js` (or update Firestore documents in `waterwaySources`, `waterwayTerminals`, `waterwayNotices`).
2. Attach the authoritative HTTPS URL plus exact `publicationDate`, `effectiveDate`, and `lastVerifiedDate` (`YYYY-MM-DD`).
3. For notice revisions, keep the previous record, set its `status` to `superseded`, populate `supersededByNoticeId`, and add a timeline entry; point the new notice's `supersedesNoticeId` back to the prior ID.
4. Run unit, API, and regression tests plus `npm run lint` and `npm run build` before merging.

## 7. Schema Migration & Rollback
- Client schema `chs-inland-waterway/v1` migrates non-destructively from `v0` via `migrateInlandWaterwayState`.
- `rollbackInlandWaterwayState` / `rollbackStoredInlandWaterwayState` downgrades cleanly to `chs-inland-waterway/v0` without dropping user draft text.
- Server API fails closed (`503 storage_unavailable`) in deployed environments when Firestore Admin SDK is unavailable and (`503 actor_salt_missing`) when `INLAND_WATERWAY_ACTOR_SALT` is unset.

## 8. Non-Submission & Accessibility Commitments
- Structured service enquiries are strictly **preparation-only**; Civic Help Setu never transmits or submits enquiries to government or port agencies.
- UI supports keyboard-only `tablist` navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`), semantic landmarks and headings, screen-reader live regions, `>= 44px` interactive targets, narrow mobile layouts (`<= 768px`), low-bandwidth compact mode, language selection (`en`, `hi`, `bn`, `ta`) with unofficial-translation disclosure, and printable summaries via `@media print`.
