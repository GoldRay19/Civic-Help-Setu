# Emergency response directory data quality and authority audit

## Purpose and scope
This feature is a review workbench for the quality of emergency-service directory records. It checks completeness, source URL format, verification dates, scheduled review dates, publication state and possible duplicate entries. It is not a live emergency directory and does not itself certify that an authority or service exists.

## Record model
Each record uses:
- `id`: stable record identifier.
- `service` and `category`: public service name and grouping.
- `jurisdiction`: State/UT, district, block, municipality or other explicitly scoped area.
- `authority`: department or statutory body responsible for the listing.
- `source`: authority-published HTTPS page or dataset.
- `verifiedAt`: date a human reviewer last opened and checked the source.
- `reviewBy`: planned next review date.
- `status`: draft, published, withdrawn, unavailable or unknown.
- `notes`: non-personal editorial review note.

## Automated quality rules
1. Required fields must be present.
2. Source links must parse as HTTPS and must not embed credentials. This is only URL hygiene; a reviewer must independently confirm ownership.
3. Dates must be real ISO calendar dates. Future verification dates are blocked.
4. Verification older than the configured review window is flagged stale.
5. A passed review-by date is flagged overdue.
6. Duplicate candidates are identified from normalized service, category, jurisdiction, authority and source values.
7. Publication status must use the supported vocabulary. The tool does not automatically publish any record.

## Human review workflow
1. Add or import a candidate record.
2. Confirm the exact service, jurisdiction and responsible authority.
3. Open the source and confirm it is controlled by the responsible authority.
4. Compare the source with current official notices and check that it is still reachable.
5. Record the date checked and a review-by date based on the source's update frequency.
6. Resolve duplicate candidates and record the reason when similar records are legitimately distinct.
7. Keep a record as draft, withdrawn, unavailable or unknown if evidence is insufficient.
8. Export a review snapshot for an authorised reviewer; do not treat a client-side export as a signed audit log.

## Freshness and uncertainty
The default freshness threshold is 30 days and is a review prompt, not a legal or operational expiry. A recent date does not prove correctness. A stale date does not prove that a service is unavailable. Public emergency listings should display their source and last-checked date, and should clearly say when information is unknown or cannot be confirmed.

## Privacy and security
- Do not store resident complaints, staff personal details, private telephone numbers or sensitive emergency contacts in this catalogue workbench.
- Do not expose internal reviewer identities in public exports.
- Imported JSON is untrusted, limited to 500 records and 1 MB in the UI.
- CSV output escapes cells and neutralises formula-leading values.
- This preview keeps records in page state only. It does not use local storage, cookies or a remote API.

## Source ownership and update process
The department responsible for each service owns its official directory data. A production deployment should name a source steward, retain the source URL and authority identifier, schedule reviews, record corrections and expose an unavailable-source state. A source migration, government order, changed jurisdiction or public correction should trigger a re-check.

## Production limitations
This interface has no authenticated roles, server-side validation, durable records, approval workflow, immutable audit history, source crawling, notification service or official API integration. A production implementation requires a backend with access control, source provenance, signed review events, retention controls, backup, security review and operational ownership. The synthetic sample records must never be presented as real emergency contacts.
