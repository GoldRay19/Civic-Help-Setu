# Issue #5616: Rural road maintenance and seasonal access monitor

## Purpose and boundaries

The workspace links official rural-road guidance with user-entered road-segment references, document versions and private observations. It is informational. It does not certify ownership, road condition, contract completion, safety, payment or legal compliance, and it does not file a complaint or works request.

The initial catalogue intentionally contains no district segment inventory. A resident may create a private draft by transcribing a segment identifier and an ownership source. That draft stays in page memory until the resident explicitly exports it. Observations have a fixed category and date; the form does not collect a narrative, exact coordinates, images or reporter identity. The static official catalogue, derived freshness labels, private drafts and source-review flags are separate data classes.

## Data schema, versioning and provenance

`src/features/ruralRoadMaintenance/catalog.js` is the maintained, versioned source catalogue. Each record has a stable ID, version/previous link, authority ID, source kind, title, HTTPS URL, publication/effective dates (nullable when the source does not establish them), retrieval timestamp, last-checked date, checksum (nullable when not computed), availability, summary and search topics. A null date or checksum means unavailable; maintainers must not fill it by inference. `validCatalogDocument` rejects malformed metadata and non-allowlisted NRIDA hosts. `assessSource` marks a source stale after 90 days, unavailable, unknown or future-dated.

The road-draft schema is version 1: stable local ID, published segment ID, road name, state, district, broad block/locality, owner claim and ownership source, creation date, document versions, private observations, provenance and private-draft status. Document versions have stable IDs, incrementing versions, previous-version references, event dates, source authority/jurisdiction, URL, retrieval timestamp and optional SHA-256. Imports must preserve prior versions and use stable IDs; this UI currently accepts explicit user transcription rather than automated ingestion. User transcription never upgrades a record to official.

Public observation submissions use a separate strict contract: state, district, broad block/locality, public segment ID, one enumerated observation category, observed date and explicit consent. The API rejects extra fields, future dates, contact-like values and identity-like numbers. It stores a deterministic hash ID, submission timestamp, `community_observation` classification and pending status. It stores no reporter ID, exact coordinates, narrative, image or attachment. Public GET returns approved observations only. Moderation is admin-only and state/district scoped, transitions only from pending to approved/rejected, and appends a privacy-safe audit event. Approval means reviewed as a community observation; it does not make the report an official inspection, safety rating or finding.

Official documents currently included:

- NRIDA, [Standard Operating Procedure for Rural Road Maintenance Performance Based Maintenance Contract](https://www.pmgsy.nic.in/sites/default/files/SOP_PBMC.pdf). Publication and effective dates are not established in the catalogue.
- NRIDA, [Guide on Managing Maintenance of Rural Roads in India](https://www.pmgsy.nic.in/sites/default/files/pdf/GMMR_2014.pdf). The title/source identifies a 2014 guide; exact publication and effective dates are unavailable. It is labelled historical technical guidance.
- NRIDA, [Annual Report 2024–25](https://pmgsy.nic.in/sites/default/files/annual_report/Annual%20Report%202024-25English.pdf). The report describes Meri Sadak as a feedback/complaint channel; the workspace does not promise a response.

The [OMMAS portal](https://omms.nic.in/) is linked as an official record lookup. It is not treated as a verified source of any particular district road record.

## Review, correction and maintenance

The `ruralRoadSourceReviews` server collection stores only a stable catalogue ID/version, revision, selected reason (`broken`, `changed`, `conflict`, `appeal`), review date/status and a privacy-safe audit event. It does not accept free text or reporter contact details. Public flags are rate-limited and duplicate-safe. Only an in-scope administrator can verify or withhold a source; backend checks enforce role and jurisdiction. A source content/version change invalidates its previous review through the source digest check in the shared review store.

Review source links at least every 90 days and when a user flags a change. Run `node scripts/check-rural-road-source-catalog.mjs` to validate catalogue metadata and freshness; run it with `--network` to make a timed HEAD request and check the final host/status. A failed network probe is a review signal, not proof that a source was withdrawn. A reviewer should open the issuing authority’s source, confirm title and content, record the date, then verify or withhold it. Conflicting local instructions remain unresolved and should be withheld until an authoritative record clarifies them. Source flags are not reports about road safety or official works complaints.

Private drafts are held only in component memory and are discarded when the page is closed or reloaded unless exported by the user. The app does not retain draft files. Source flags and review audit entries use the repository’s existing Firestore-backed checklist review store. Public observation submissions use the `ruralRoadObservations` Firestore collection and contain only the fields described above. Deployment owners must apply database retention and backup policy to both collections. No migration is needed. If an endpoint is rolled back, remove its route mapping and handler; existing records remain readable only through deployed code that knows their schema.

## Limitations

No state/district authority registry or current road-segment dataset is bundled. State/ district ownership, contract status, seasonal closures and completion claims must be added only from a cited primary record and reviewed. A public source URL or user-entered checksum is not itself proof that the linked document is current or authentic. The source checker currently assesses catalogue metadata and review age; it does not crawl or hash remote PDFs automatically.

## Manual QA

1. Open `/learn/rural-road-maintenance-monitor` at phone width and desktop width. Confirm no horizontal overflow; tab through headings, filters, links, review controls and forms. Check 200% zoom and visible focus.
2. Search `maintenance`, select `maintenance-policy`, then reset. Verify result count and deterministic order. Search an unmatched term and confirm the empty message.
3. Turn the browser offline or make the review endpoint fail. Confirm the source failure is announced while static source citations remain visible; retry after restoring the endpoint.
4. Confirm no district road segment is prefilled. Add a private draft with a sourced segment ID; try an HTTP link and missing required values; confirm validation. Add a document, then a later version with the same stable ID and confirm both versions remain in the timeline with retrieval date and source link.
5. Add a private observation and confirm it is labelled community-observed/private/unverified. Review the export warning, explicitly consent, export, then delete the in-memory draft. Confirm nothing is automatically submitted.
6. Submit an observation with consent. Confirm it is pending and absent from public results; verify extra fields and personal-looking values are rejected. As a non-admin, confirm the review queue is unavailable. As an authorized in-scope admin, approve or reject a report and confirm only approved community observations appear publicly.
7. Submit a source flag using one of the enumerated reasons. Confirm no reporter details or free text are requested. As a non-admin, confirm source decision controls are unavailable. As an authorized in-scope admin, verify a current source or withhold it and confirm the source status changes.
8. Print only after checking the export consent box. Confirm the printed view contains the selected record and provenance, not the rest of the application.

Automated unit and endpoint tests cover metadata validation, freshness boundaries, stable filtering, version lineage, observation separation, duplicate-safe source flags and public reports, privacy-safe payloads, administrator scope, unavailable persistence and route dispatchers.
