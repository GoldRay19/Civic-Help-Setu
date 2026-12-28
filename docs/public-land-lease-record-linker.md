# Public Land Lease Renewal, Public Notice and Community Objection Record Linker

## Purpose and boundaries

The learning route `/learn/public-land-lease-record-linker` helps a resident or civic researcher organize links to publicly published lease records, renewal notices, public objections, hearings, decisions, and renewal orders. It is a source index and chronology, not an official land-record search, title check, legal opinion, lease validity check, or allegation tool. It never submits an objection, complaint, or application.

There are no preloaded lease cases. A source pointer is not evidence that a specific lease exists. Each user-entered document row is marked **user-entered · not independently reviewed**. Missing documents are a coverage gap and do not imply misconduct or a legal result. Links marked inferred are separate from links the user says are explicit in the source documents.

The interface does not ask for names, full parcel or lease identifiers, exact home addresses, narratives, credentials, or document uploads. Local records remain in the browser until the user exports them. Exports should be reviewed before sharing.

## Data model and schema

Local bundle envelope:

```json
{
  "schema": "civic-help-setu.public-land-lease-records",
  "schemaVersion": 1,
  "exportedAt": "ISO-8601 timestamp",
  "disclaimer": "source-reference and non-determination statement",
  "jurisdictions": [{ "id": "jurisdiction-example-abc123", "label": "Example jurisdiction" }],
  "authorities": [{ "id": "authority-example-revenue-abc123", "name": "Example revenue office", "jurisdictionId": "jurisdiction-example-abc123" }],
  "documents": [],
  "relations": [],
  "observations": []
}
```

Authority and jurisdiction are normalized into separate stable-ID entity tables. Each document stores `authorityId` and `jurisdictionId` references together with display snapshots, so imports can validate that a record is connected to the intended jurisdiction. The generated authority ID is scoped to its jurisdiction. A document entry also has a stable local `id`, positive `version`, `previousVersion`, `kind`, title, source title and official HTTPS URL, optional publication/effective/expiry dates, user-entered source-check date, optional SHA-256 checksum, availability state, and entry date. The browser stores every version; an update appends a version and never overwrites earlier entries. A cross-jurisdiction link remains possible, but the UI labels it for authority hand-off confirmation.

Relations contain `id`, `fromId`, `toId`, a relation kind (`supersedes`, `refers-to`, or `same-process`), and `basis` (`explicit` or `inferred`). Both record IDs must exist. Inferred links are labelled as possible associations and must not be read as a verified case connection.

Observations contain only an ID, enumerated category, date, and `unverified` status. Free-text reports and identity fields are not accepted. Records and links use stable IDs for the life of the local bundle. The importer rejects unknown record properties, bad dates, invalid URL domains, inconsistent version chains, duplicate IDs/versions, broken relationships, and bundles larger than 1 MB or 5,000 items. A merge never overwrites a conflicting existing version.

Search matches record titles, authority names, jurisdiction labels, and source URLs. Combined filters cover jurisdiction, authority, record type, source freshness, relationship certainty, and publication/source-check date range. Results sort by date, stable record ID, and version, and are paginated at 25 rows.

## Official source pointers

The seeded directory contains only broad discovery sources, not invented local lease documents:

| Source | Authority | URL | Scope and limits | Last checked |
| --- | --- | --- | --- | --- |
| Digital India Land Records Modernization Programme | Department of Land Resources, Government of India | <https://dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa> | National land-record modernization information; not a lease register or title determination. | 2026-12-28 |
| Gazette of India eGazette portal | Department of Publication, Government of India | <https://egazette.gov.in/> | Central Gazette discovery; users must open the exact publication and verify the issuing authority. A portal search result does not establish a lease outcome. | 2026-12-28 |

Neither pointer publishes a general effective date for all lease records. The UI labels publication/effective dates unavailable for these general portal entries. Local record dates come only from the source row entered by the user. The DoLR describes DILRMP as a programme implemented with State/UT governments; the workspace therefore does not map it to a particular local lease authority. The Gazette portal describes central Gazette publication, so it is not presented as a complete source for state or local records.

## Source review and freshness

Maintain the seed source URL, title, authority, scope note, jurisdiction, and `checked` date in `src/features/publicLandLeaseRecordLinker/catalog.js`. Review source pointers at least every 90 days and after a reported change. Do not move a source to an active state based only on a citizen report.

The anonymous review API accepts only a catalog ID, catalog version, enumerated reason (`broken`, `changed`, `conflict`, `appeal`), and review revision. It does not accept a lease reference or user narrative. Admin publication/withholding actions use the existing shared `createChecklistHandler` authorization and Firestore review store. Admins must have the existing admin role and jurisdiction scope. The API sets private/no-store response headers and applies the shared read and write rate limits. If the review service is unavailable, the interface leaves local source pointers visible and reports the service error. Separately, the client has a private local queue for stale, unavailable, or future-dated record references; that local queue is never sent to the server.

User-entered record URLs are restricted to HTTPS `.gov.in` and `.nic.in` hosts. This validates domain shape only; the application cannot prove that a URL is an official document, that a document is current, or that its contents are complete. `checked` is entered by the user for their own check. It is not represented as a platform verification. A date more than 90 days old, missing, future-dated, or marked unavailable receives a visible state.

## Ownership, moderation, retention, and limitations

- Feature data and source pointers: maintainers of Civic Help Setu’s public land lease linker.
- User record metadata and category-only observations: browser-local storage under `chsetu-public-land-lease-record-linker-v1`.
- Source review queue: existing Firestore-backed `publicLandLeaseSourceReviews` collection, operated through the shared source-review authorization path.
- Moderation: authorized administrators review only catalog source pointers. They do not certify a lease record, title, objection, or outcome.
- Retention: local drafts persist until the user clears them or browser storage is cleared. The user can download the JSON source bundle. Server-side review records follow the repository’s Firestore retention and access controls.
- Limitations: no automated ingestion of lease notices, no live cross-portal search, no file storage, no map, no legal interpretation, no official submission, and no assurance that all jurisdictions publish records online.

## Migration and rollback

Schema v1 is feature-local and has no database migration. A future schema change must increment `schemaVersion`, retain a v1 importer or provide an explicit local export/migration step, and reject unsupported versions without replacing local data. To roll back a release, remove the learning route and API endpoint while keeping the existing generic review collection intact. Do not delete prior review documents as part of rollback.

## Maintenance and manual QA

1. Verify each source pointer, issuing authority, scope note, URL, and checked date directly on the linked government page. Check that no source is described as a complete lease register.
2. Open `/learn/public-land-lease-record-linker` on desktop and a narrow mobile viewport. Confirm the source cards reflow, no horizontal overflow appears, and no private record is preloaded.
3. Navigate with keyboard only. Tab through links, filters, record form, relation form, review controls, import/export controls, and dismissible announcements. Confirm visible focus and meaningful labels.
4. Add a record with an official HTTPS URL and source dates. Confirm it is labelled user-entered and unreviewed, and a missing date remains “Date not recorded.”
5. Try an HTTP URL, a non-government domain, impossible dates, a 10+ digit identifier, and inverted effective/expiry dates. Each must be rejected without changing the register.
6. Add a second version. Confirm version 1 remains visible in history. Add a relation with inferred basis and confirm the warning stays visible. Try duplicate and self-links.
7. Filter by jurisdiction, record type, freshness, query, and explicit/inferred relationship; reset and confirm stable ordering and counts.
8. Export a JSON bundle, import it into an empty browser register, then import it again. Confirm exact duplicates are idempotent and conflicting same-version content is rejected without partial import.
9. Import malformed JSON, an unsupported schema version, a file over 1 MB, invalid relationships, and an incomplete version chain. Confirm the local register remains unchanged.
10. Simulate offline and failed source-review responses. Confirm errors are announced and local work remains usable. Restore the service and refresh.
11. With an authorized admin account, verify source-review publication actions are server-authorized and audited. With a non-admin account, confirm publication is rejected.
12. Print and export the bundle. Confirm source URLs, source-check dates, version history, disclaimers, and explicit/inferred link labels remain understandable.
