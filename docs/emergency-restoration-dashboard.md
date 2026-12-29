# District Emergency Public Service Restoration Dashboard

## Purpose and boundaries

The Learn tool at `/learn/district-emergency-public-service-restoration` helps residents and civic maintainers organize source-linked public updates across water, transport, health facilities, electricity, sanitation, communications, and local administration. It does not ingest a live district feed, certify a service as restored, predict restoration, determine an agency's legal responsibility, or submit anything to government.

The initial workspace contains no incident records. The SACHET portal and Integrated Government Online Directory are navigation pointers only: SACHET is a national alert portal; IGOD lists government websites, including district sites. Neither is treated as a district service-restoration record.

## Data schema (version 1)

### Restoration record

`{ schemaVersion, id, scopeId, seriesId, version, supersedesId, jurisdiction, serviceId, status, recordType, authority, source, reviewState, enteredAt }`

- `id`: stable record version ID. `scopeId`: non-identifying incident grouping key. `seriesId`: non-identifying notice series key; a series cannot change jurisdiction, incident group or service.
- `jurisdiction`: India, state/UT, district, and optional broad ward/locality. Entries are never grouped across state or district boundaries.
- `serviceId`: one service category from the catalog.
- `status`: wording attributed to the referenced notice or community observation (`disrupted`, `limited`, `restoration-reported`, `unknown`). It is not an app-confirmed fact.
- `recordType`: `official-notice` or `community-observation`. Community observations remain separate and unverified.
- `authority`: name and authority-level text as entered. The app does not infer the competent office.
- `source`: URL, title, publication/observation date, effective/observation date, last-checked date and retrieval date. Official source URLs must use HTTPS and a `gov.in`, `nic.in`, or `gov` host, without query strings. URL shape does not prove source authenticity.
- `source.availabilityStatus`: `not-checked` or `reported-unavailable`. The latter is a user report and is never shown as an independently confirmed link failure.
- `reviewState`: always `unverified` for browser-created/imported entries. This UI has no authority to publish or promote records.
- `enteredAt`: browser entry timestamp or source last-checked date for imported data.

### Service relationship

`{ schemaVersion, id, scopeId, jurisdiction, fromServiceId, toServiceId, relationshipType, sourceUrl, enteredAt }`

Relationships are `working-hypothesis` by default. `official-source-linked` requires a government URL but still remains unreviewed. No relation is inferred from two notices, and the app does not compute restoration dependencies or causal predictions.

### Freshness, conflicts, and history

For emergency status records, a last-checked date more than 24 hours before the reference time is marked stale. Date-only inputs are evaluated from UTC midnight, so this threshold is conservative around day boundaries. Staleness means “check the original source again”; it does not establish that a source link is unreachable. Link reachability is not automatically probed.

Each update appends a new version with an incremented version and a `supersedesId`. Earlier versions are preserved by app operations; browser-local data is not cryptographically tamper-proof. The importer is idempotent for identical record/version entries, rejects conflicting duplicate IDs, validates version links and does not overwrite history. Conflicting status values for the same service in the same state, district, and incident group enter the local review queue and are shown side by side. Different services do not create a conflict just because they share an incident group.

## Sources and verification

The source directory currently includes:

- SACHET — National Disaster Alert Portal, NDMA: https://sachet.ndma.gov.in/
- Integrated Government Online Directory, Districts, NIC/MeitY: https://igod.gov.in/districts

The source directory was checked on 2026-12-28. Directory pointers are flagged stale after 30 days without a new check. The pages do not expose a stable publication/effective date in the directory pointer, so the UI says those dates are not stated. This date is not represented as an update timestamp for any notice. Maintainers must verify source ownership, URL, applicable jurisdiction, notice dates and exact status wording against the original page before adding a record. A listed government hostname alone is not enough.

## Privacy, storage and review responsibilities

Dashboard entries, dependencies and audit events are stored in browser local storage. There is no server persistence, account link, analytics event, attachment upload, public map or cross-user sharing. The app redacts common identifier patterns from text fields and rejects source URLs with query strings; users must still inspect an export before sharing it. Use a non-identifying `scopeId`; do not enter names, exact home addresses, phone numbers, account references, medical details or credentials. Delete controls clear the local dashboard.

The review queue is local triage for stale entries, unreviewed records, self-reported unavailable links, source-status disagreements within the same service group and unsourced relationship hypotheses. It does not send a report to Civic Help Setu maintainers. An authorized maintainer must review the original source through the project's existing editorial process before any information is incorporated into a centrally maintained public catalog. No UI action in this feature marks a record verified. Local history is exported with the source bundle and checked during browser restore.

## Maintenance, migration and rollback

Service and source pointers live in `src/features/emergencyRestorationDashboard/catalog.js`; entity validation, filtering, version ordering and export logic live in `model.js`. Schema changes require a `DASHBOARD_SCHEMA_VERSION` increment and a storage migration or explicit reset path. The current loader rejects unknown schema versions and opens an empty workspace; users should export before upgrading. Rollback consists of reverting the feature route and folder; no server or Firestore migration is introduced.

Review official directory pointers at least monthly and after known agency portal changes. Review emergency notice references before use; the 24-hour freshness label is a prompt to re-check, not an external monitoring guarantee.

## Manual QA

1. Open `/learn/district-emergency-public-service-restoration` on desktop and phone width. Confirm there are no seeded incidents, the official source pointers are linked, and scope/privacy text is visible.
2. Add an official notice entry with a government URL, valid dates and a non-identifying group ID. Confirm it is shown as unverified and displays authority, source, publication/effective and last-checked dates.
3. Add a second version for the same jurisdiction/group/service. Confirm the first version remains in history and the current table shows the latest version.
4. Add a same-group record with a different status and confirm the local review queue flags disagreement. Add the same group ID in a different district/state and confirm it remains a separate timeline.
5. Add an unsourced relationship; confirm it is labeled a working hypothesis and does not predict restoration. Try a cross-district relationship and confirm validation rejects it.
6. Export and re-import the JSON bundle. Confirm identical records are ignored, malformed source URLs/dates/versions are rejected, and methodology/source links remain in the export.
7. With keyboard only, reach each input, filter, export, import and delete control. Check visible focus, headings, table caption/headers, responsive overflow, 200% zoom and a screen reader's announced labels.
8. Test browser offline and storage unavailable/full conditions. Confirm an accessible alert is shown; do not interpret it as an official service outage.
