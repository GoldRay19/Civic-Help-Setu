# Public examination paper-leak reporting guide

## Product scope

Open /learn/exam-paper-leak-evidence-guide from the Learn index. Issue 4812
already provides a question and syllabus errata planner, and the state exam
support guide covers accommodation, centre changes and other requests. Neither
provides a dedicated leak-preservation workflow. This guide adds a non-content
observation checklist, jurisdiction and authority routing, private preparation,
source review and a reviewed summary.

Students and witnesses can use the guide without signing in. They can record
broad observation type and date, check preservation steps, and prepare an
editable summary. Signed-in users can save structured drafts and an optional
redacted official acknowledgement. Administrators review source corrections.
The guide cannot authenticate a paper, investigate a person, decide whether
an offence occurred, submit a complaint, or obtain a government decision.

## Safe workflow

Stop viewing alleged material. Do not request, download, copy, forward, or
publish it. Record only the time and broad channel of an observation already
made. If an original message is already held, leave it unchanged where safe
and lawful and ask the competent authority how to preserve or hand it over.
Do not contact alleged sellers or investigate. Check the current examination
notice for the responsible board or commission. For suspected offences, contact
local police. For online incidents, consult the national cybercrime portal
where applicable. Keep a redacted acknowledgement and follow up through the
official channel. An external link opens another service and does not submit
anything from this guide.

## Sources and review

The versioned schema records ID, authority, jurisdiction, examination body,
source kind, official URL, date and date type, last verification, refresh
interval and status. Dates may be unknown for directories. The national Act
and Uttar Pradesh Act are historical legal references, not a determination of
applicability. The central Act applies to specified or notified authorities.
Check amendments and current examination notices before relying on either.
The Uttar Pradesh record does not apply automatically to other states or
central examinations held in Uttar Pradesh.

- National Act: https://www.indiacode.nic.in/bitstream/123456789/20100/1/a2024-01.pdf
- Uttar Pradesh Gazette: https://www.indiacode.nic.in/bitstream/123456789/21000/1/8of2024_english.pdf
- CBSE regional directory: https://www.cbse.gov.in/cbsenew/RO.html
- Cybercrime portal FAQ: https://cybercrime.gov.in/Webform/FAQ.aspx

The seed records reflect a reference check on 9 August 2026. Directory
publication dates are unknown. No live source polling or legal monitoring is
connected. Refresh directories every 30 days and legal references every 180
days, or sooner when notices change. Stale, conflicting, unavailable and
undated records are marked explicitly. A source URL alone does not establish
that a route is current. NTA's homepage is an unconfirmed entry point.

Signed-in users can request a correction using a structured reason. Admins
verify provenance and jurisdiction, then approve, reject, request revision or
retire. Approval checks the source version and URL uniqueness. Each published
version and reason is retained in the restricted source history. A repeated
request ID is idempotent. New sources can be proposed by admins. No observation
or receipt is published in the source register.

## Privacy and operations

The API requires the existing Clerk and Firebase Admin setup
(CLERK_SECRET_KEY and FIREBASE_SERVICE_ACCOUNT). Admin roles are verified on
the server. Drafts and receipts are keyed by the authenticated account hash.
Client Firestore access to the new collections must remain denied. Structured
device drafts are saved only on request and are visible to other users of the
same browser profile. Free-text summaries are not saved to accounts or device
storage. They remain in memory until exported or printed after review.

Only a separately redacted official acknowledgement may be uploaded. The
server checks PNG type, extension, size, dimensions, checksums and decompressed
size and removes ancillary metadata. Visible content cannot be automatically
redacted or authenticated. Never upload alleged examination material. One
receipt per account is accessible for 30 days. Configure Firestore TTL on
the expiresAt timestamp for the examLeakReceipts collection group to delete
expired documents physically. TTL is asynchronous. Without TTL, expired data
remains until the owner retrieves or deletes it. Configure restricted IAM and
backup retention before enabling uploads in production. Receipts are never
included in exports or made available to reviewers.

The API uses new collections for sources, versions, URL reservations,
corrections, drafts, receipts and per-account rate counters. No existing
collection is migrated. To roll back, remove the route registrations and
retain or delete the new collections according to the applicable retention
policy after checking backups. Source listing and queues are capped at 100
records per request.

## Verification

Run `npx vitest run src/features/examLeakReporting api/_lib/handlers/exam-paper-leak-guide.test.js src/learn/LearnRoutes.test.jsx src/components/Navbar.test.jsx`
and `npm run build`. Tests exercise validation, matching, source freshness,
review permissions, idempotence, private storage, PNG metadata removal,
keyboard focus, offline recovery and export review.

Manual checks

- Select CBSE and a state. Confirm the mismatch warning appears. Select the
  national jurisdiction and check the regional directory link.
- Record only a broad observation and date. Generate a summary, edit it and
  confirm export is disabled until reviewed. Check citations in print and export.
- Disconnect the network and confirm sources are unverified and the explicitly
  saved device draft can be restored.
- With two test accounts, verify draft and receipt isolation, deletion and
  expiry. Try an invalid file and an unconfirmed receipt.
- Submit a source correction and review it with an admin account. Confirm a
  citizen cannot review it and an old source version cannot overwrite a newer
  one. Check keyboard navigation and screen-reader status announcements at
  mobile, tablet and desktop widths.

API tests use an in-memory database substitute and injected identities. Live
Clerk, Firestore IAM, TTL, actual assistive technology and production latency
still require deployment testing.
