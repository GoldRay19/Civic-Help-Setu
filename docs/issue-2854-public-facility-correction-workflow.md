# Issue #2854: report incorrect public facility information

## Purpose and boundaries

Residents can report incorrect opening hours, a closed facility, outdated public contact information, an incorrect public map pin, or another public listing issue from the existing community facility directory. The report is an unverified user observation. It is not a finding by a government office, does not amend the facility directory, and does not submit a complaint to an authority.

The feature does not request reporter name, phone, email, identity number, account credentials, exact private address, or uploaded files. For a public contact correction, reporters should link to a public page rather than enter contact details. The optional reference URL, issuer, and date are user-provided and remain unverified until a moderator checks the linked material.

## Existing patterns and changes

The feature reuses the existing community facility correction modal, API mount, Admin page queue, Firebase Admin client, Clerk verification, and abuse-control helpers. The prior endpoint used an in-memory queue and exposed its queue through unauthenticated GET; the former Admin controls changed status only in browser state; and the user form displayed a locally generated receipt when the server could not be reached. Those paths are replaced with durable submissions, protected review operations, and explicit error states.

## Data contract and workflow

`src/services/communityFacilityCorrectionService.js` defines the versioned report payload and shared validators. A report contains the selected public facility ID/name, correction category, state and optional district, current and suggested listing text, a short observation, and an optional unverified source reference. Audit events use `public-facility-correction-audit/v1`. No reporter identity or network address is stored in the report document.

User form states are local `draft`, `submitting`, `error`, and server-confirmed `submitted`. The server workflow is:

1. `submitted`
2. `under_review`
3. One moderator result: `verified_pending_catalog_update`, `not_verified`, or `closed_no_change`

“Verified — listing update pending” means the moderator verified the report/reference for a later catalogue change. It does not publish a change. Publication remains a separate maintainer-reviewed catalogue edit.

Every submission creates an initial audit entry. Each moderator action increments a revision and appends an audit entry in the same Firestore transaction. A stale revision returns `409`; callers must reload before retrying. To verify a report, the moderator must enter the public URL and issuing authority they actually checked; the reporter's optional source metadata is never promoted automatically. The checked publication date is recorded as `not_stated` when the source does not show one. A report retry with the same idempotency key and payload returns the original receipt. Reusing the key for changed content is rejected.

## API and permissions

- `POST /api/community-facility-corrections/reports`: public, rate-limited report submission. Requires a valid `Idempotency-Key` header.
- `GET /api/community-facility-corrections`: health metadata only; no report data.
- `GET /api/community-facility-corrections/reviews?limit=20&cursor=...`: Clerk-authenticated admin-only, jurisdiction-scoped queue.
- `GET /api/community-facility-corrections/audit?reportId=...`: Clerk-authenticated admin-only history for an in-scope report.
- `POST /api/community-facility-corrections/review`: Clerk-authenticated admin-only transition with expected revision and a reason for final decisions. Verification also requires a moderator-entered checked source URL and issuer; publication date can be explicitly absent.

The server derives the moderator role from verified Clerk public metadata through the established `defaultVerifyApprovalActor` flow. A browser role or user-supplied jurisdiction is never trusted for authorization. Admin accounts with a jurisdiction scope can read/review records for the exact matching state or district; `*` allows the repository’s global admin scope.

Production configuration uses the existing `CLERK_SECRET_KEY` and `FIREBASE_SERVICE_ACCOUNT` environment settings. If Firebase Admin is unavailable, submission returns `503` and the UI does not claim that a report was received. Deployments should provision Firestore collections `communityFacilityCorrectionReports` and `communityFacilityCorrectionAudit` through the normal Firebase Admin runtime and deploy the matching composite index from `firebase/firestore.indexes.json`. The endpoint uses Firestore Admin SDK writes; client code has no direct collection access.

## Validation, privacy, and abuse controls

- Server and client share category, length, date, URL, and sensitive-value validation.
- Source URLs must use HTTPS and cannot contain URL credentials or query parameters; reference fragments are removed.
- Reporter free text is bounded and checked for common identity, contact, and credential patterns. Pattern checks cannot detect every personal name or sensitive phrase, so the UI warns users to omit personal details.
- No IP address is written to report or audit documents. The existing in-memory rate limiter uses the request address only as a transient bucket key and is per serverless instance; it is not a global abuse-prevention guarantee.
- The report and audit documents have no automatic retention/deletion job in this change. Maintainers must follow the repository’s data retention policy and can remove a report through authorized operational procedures; no public deletion endpoint is exposed.
- Search/status filtering and oldest/newest sorting operate on the moderator’s loaded page; the API provides stable cursor pagination. User text is not added to public analytics, URLs, or logs.

## Test and manual QA

Automated coverage exercises schema validation, sensitive text and URL rejection, moderator-entered source provenance, duplicate-safe retries, durable-storage failure, public queue isolation, auth roles, state/district scope, page cursors, audit creation, optimistic concurrency, and accessible loading/error/retry/empty states. Synthetic example facilities and `example.gov.in` links appear only in test fixtures; they are not verified public records.

Manual checks:

1. Open the community facility directory at desktop and narrow mobile sizes, open a correction form, and tab through all labelled controls.
2. Submit an hours, closed, contact, and map-pin report. Confirm the success state says “submitted for moderator review” and that the public listing is unchanged.
3. Disconnect the API or use an unavailable test endpoint. Confirm no receipt is shown and the draft remains available for retry.
4. Add a phone, email, identity number, credential, non-HTTPS URL, query-bearing URL, malformed date, and overlong value. Confirm local validation blocks the request and server validation independently rejects crafted requests.
5. Open the Admin queue without a session, as a non-admin, and as an admin. Confirm the queue contents and audit endpoint are unavailable unless the server verifies an admin role.
6. Use an admin with state/district scope and confirm records outside that scope cannot be listed, opened in audit, or reviewed.
7. Start review, then verify/reject/close. Confirm the revision and audit history change, a stale action returns conflict, and a verified report does not automatically change the listing.
8. Reload the page and confirm no draft is persisted in browser storage. Confirm the queue uses real API data only and has no sample records.

## Rollback

Revert this change’s service, store, API handler, report/admin components, tests, helper fixture, and documentation. No existing public facility record or client-side storage is migrated. The correction endpoint remains mounted at the same API key, so rollback restores the older behavior and should be accompanied by an immediate review of any pending Firestore reports created after deployment.
