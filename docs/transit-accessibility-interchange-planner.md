# Public transit accessibility interchange planner

Issue: #5604

## Scope and user journey

The tool helps passengers, caregivers, access advocates, transit operators, and Civic Help Setu editors inspect source-linked station attributes, transfer paths, and dated lift notices. Start with the operator's own station/status source, import a versioned JSON record locally, select an origin and destination, inspect every transfer and required lift, then export an accessible text summary for personal use. A local observation can be recorded by station, date, and fixed category. It is not published or submitted.

The current repository does not contain an independently reviewed, cross-operator interchange dataset. The explorer deliberately starts empty. It does not invent station records, infer a transfer from names or geography, estimate a route, or treat an unknown lift as operational. All user imports are downgraded to unverified in browser memory. A route can be labelled source-reviewed only if a future maintainer-published record explicitly has reviewed source state; user JSON cannot set that state.

The screen is an informational planner, not a live service, emergency, booking, dispatch, accessibility certification, or government submission service. Confirm lift, platform boarding, transfer conditions, and assistance directly with the relevant operator before travel. Operators control station facts and live outage reports; Civic Help Setu editors only review the provenance and presentation of its own source cards.

## Data schema version 1

Imports use `schemaVersion: 1` and contain `datasetId`, `retrievedAt`, and arrays named `authorities`, `sources`, `stations`, `assets`, `transfers`, and `notices`.

- `authorities`: stable `id`, `name`, jurisdiction (`country`, optional `state`, `district`, and `locality`), and source IDs. One authority may cover more than one district or state; each station still keeps its own jurisdiction.
- `sources`: stable `id`, `version`, `previousVersion`, title, HTTPS URL, issuing authority, jurisdiction, publication/effective/expiry dates, retrieval date, and last verification date. Date-only fields use `YYYY-MM-DD`.
- `stations`: stable ID and version chain, authority ID, name, jurisdiction, source ID, last verification date, and four explicit access states (`stepFree`, `boarding`, `wayfinding`, `information`): `step-free`, `stairs`, or `unknown`.
- `assets`: stable ID and version chain, authority and station IDs, type, source, and status (`operational`, `outage`, or `unknown`). Lift `lastVerifiedAt` may be a date or an ISO timestamp. Only a timestamp no more than 12 hours old can support a current lift state; date-only or stale checks resolve to unknown.
- `transfers`: stable ID and version chain, responsible authority, directed `fromStationId` / `toStationId`, step-free state, plain-language description, required asset IDs, source, and verification date. Reverse transfer edges must be explicitly supplied.
- `notices`: stable ID and version chain, authority and asset IDs, published/effective period, source ID, title, status (`outage`, `resolved`, or `unknown`), and a timestamped last verification. Outage notices do not erase prior versions.

Record IDs are stable across versions. `version` starts at 1 and increments by one; `previousVersion` points to the immediately preceding integer. The importer rejects duplicate IDs/versions, broken version chains, unknown references, invalid dates, non-HTTPS URLs, oversized files (over 1 MB), and datasets over 5,000 records. It accepts exact schema fields only to avoid carrying unneeded personal data. No passenger identity, contact, credential, precise address, or uploaded image field is part of this contract.

## Provenance and status handling

The source cards link to official material from the [Department of Empowerment of Persons with Disabilities' accessibility guidance listing](https://depwd.gov.in/en/document-category/standards-guidelines-notified-under-the-rights-of-persons-with-disabilities-rules-2017/), its [Harmonised Guidelines and Standards for Universal Accessibility in India 2021 page](https://depwd.gov.in/en/document/harmonised-guidelines-standards-for-universal-accessibility-in-india-2021/), the [Delhi Metro passenger portal](https://new.delhimetrorail.com/), and [RailMadad](https://railmadad.indianrailways.gov.in/madad/final/home.jsp). The DEPwD page lists Ministry of Railways station accessibility guidance dated 8 March 2024 and the universal accessibility guidance listing dated 5 June 2023. The portal links are examples for their named operator only; RailMadad is only for Indian Railways. None of these cards supplies a station or current lift claim.

Every imported station, transfer, asset, and notice displays its source title, URL, jurisdiction, publication/retrieval/verification dates, version, and unverified state. Missing dates render as unknown. Station source checks older than 90 days are stale. Lift/outage status older than 12 hours, future-dated, date-only, missing, or unsupported is unknown. Active documented stairs or a fresh outage are recorded constraints. A network with unresolved data is never described as confirmed accessible. A missing path in this dataset does not mean no service or accessible route exists.

The online editorial queue uses the repository's source-review transaction and audit store. Reports contain only a fixed source ID, version, review revision, and enumerated reason. Publishing or withholding requires the existing server-side administrator role and jurisdiction check. The client does not decide that a passenger observation is an official outage. Source links are checked manually by maintainers; the application does not crawl the operator sites or claim automated health monitoring.

## Privacy and retention

Imported files and local observation notes remain in React memory and disappear on reload/close. The app does not upload the import, save passenger paths, use precise coordinates, or attach photographs. Observation entries are only a selected station, date, and fixed category. Users can clear them in the screen. Journey exports contain station names, source references, dates, and caveats; they do not include private local observations.

Anonymous source flags are rate-limited and contain no reporter narrative, contact detail, journey, or location. Editorial changes are recorded with revision, source digest, transition, timestamp, and a hashed actor identifier by the shared review store. Existing server authorization applies to publish/withhold actions.

## Ownership and maintenance

Transport operators own station, interchange, lift, and disruption information. Civic Help Setu maintainers own the curated source-card metadata and review queue. Review official source cards at least every 90 days and immediately after a broken-link or changed-source flag. Reviewers should consult the issuing operator's current page or document, record its publication/effective period and the date checked, preserve earlier versions, and keep conflicts visible until resolved. Never convert a community note into an operator record without an attributable official source.

## Tests and manual QA

Focused automated tests cover schema validation, duplicate versions, missing links, jurisdiction boundaries, stale source/lift data, outage and resolved notice history, deterministic route options, privacy-safe local note behavior, source-review authorization boundaries, endpoint failure states, and learn-route registration.

Manual QA:

1. Open Learn → Public Transit Accessibility Journey and Lift Status Planner. Confirm that the empty state does not claim a station or lift is accessible.
2. Keyboard-tab through import, filters, source cards, review flags, and journey controls. Check visible focus and screen-reader labels/status announcements.
3. Import a maintainer-reviewed, redacted JSON snapshot. Confirm every imported source is labelled unverified, dates and jurisdictions are visible, and unknown lifts remain unknown.
4. Try a malformed JSON file, an HTTP URL, duplicate IDs, broken relationships, unsupported schema, and a file over 1 MB. Confirm each failure can be corrected without losing the page.
5. Select a route with a recorded lift outage, a stale lift timestamp, and an unknown transfer in separate fixtures. Confirm each constraint appears and no route is called confirmed accessible.
6. Add a local observation, reload, and confirm it is gone. Confirm source flags do not include notes, station, or journey data.
7. Test at phone width, 200% zoom, reduced bandwidth, offline mode, print preview, and keyboard-only navigation. Confirm no horizontal page overflow; the table may scroll within its labelled container.
8. Verify the official source cards open their cited agencies, and confirm that RailMadad is labelled for Indian Railways only.

## Migration and rollback

No client database schema or Firestore security-rule migration is required. Review documents use the existing server-side review collection pattern under `transitInterchangeSourceReviews`. Rollback is to remove the learn route and its API dispatcher mapping, then remove the new feature files. Existing source-review documents are append-only audit records and can be retained; do not delete or rewrite prior review events during rollback.
