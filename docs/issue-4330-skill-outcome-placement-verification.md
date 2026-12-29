# Government skill training outcome and placement verification

Issue #4330 adds the integrated learning route
`/learn/skill-outcome-placement-verification` and
`/api/skill-outcome-verification`. The API uses the existing Vercel dispatcher,
Clerk session verification, CSRF middleware and Firebase Admin Firestore.

## Repository review

The following searches were used to check for overlap.

```sh
rg -l -i 'placement claim|placement rate|placement outcome|placement verification|training outcome' src/features src/pages src/components api/_lib/handlers
rg -l -i 'skill.*placement|placement.*skill' src/learn/routes src/features src/pages
```

`skillTrainingDisclosure` covers accessibility and batch cancellations.
`public-skill-training-attendance-certificate-assessment-results` covers
obtaining attendance and assessment records. The apprenticeship placement
compliance workbench covers apprenticeship disclosures with local preview
roles. These do not provide the combined government skill claim comparison,
source history and server-authorized correction workflow implemented here.

## People and journey

- Learners and residents enter from the Learn directory, search public
  references, inspect provenance and compare a stated period, cohort and
  denominator. The comparison is descriptive and user-entered values remain
  unverified.
- A learner can prepare a dated, editable action summary, complete the
  checklist, review it and print or export it with source citations.
- Signed-in users can save an account draft, upload one private PNG, submit a
  structured correction or dispute and follow its review status. Nothing is
  filed with a government authority by this workspace.
- Administrators can queue new or revised records, independently approve,
  reject or request revision, flag uncertainty or conflicts, refresh reviewed
  sources and retire records. Changes require a reason and create audit events.
  The server verifies the role and prevents self-approval.
- The journey moves from reference discovery to comparison, preparation and
  external hand-off. Account drafts and correction status are separate from
  published claims.

## Scope and authority

DGT describes CTS national standards and state/UT administration of ITIs.
For an institution placement claim, ask the issuing institution and confirm the
state directorate. NCVET regulates the relevant awarding-body ecosystem.
For a PMKVY national claim, consult MSDE and the cited programme period.
Delhi contact information is linked for Delhi records. CPGRAMS is an external
channel for applicable public-service grievances. Users must confirm its scope
and submit there themselves.

The workspace does not certify qualifications or employment, determine
eligibility, verify an individual's job, make legal findings, or submit
applications. General explanatory text is labelled separately from official
guidance and published claims. Hindi interface text is unofficial and does
not alter official source wording. Other interface text falls back to English.

## Provenance and data model

`model.js` contains stable IDs, jurisdiction and claim types, source URL
allowlists, publication and verification dates, version, kind, period,
cohort, denominator and reported value where available. Unknown dates and
denominators remain unknown. Source states include stale, uncertain,
conflicting, unavailable, retired and unverified. A reference becomes stale
90 days after verification. Review sources at least every 90 days and sooner
when a programme or publication changes. Refresh is a human action.

Initial references include [DGT CTS](https://www.dgt.gov.in/en/CTS),
[NCVET adoption guidance](https://ncvet.gov.in/wp-content/uploads/2024/12/Guidelines-on-Adoption-of-Qualifications-2024.pdf),
[MSDE's PMKVY statement via PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238230)
and [ITI Arab Ki Sarai placement data](https://itinizamuddin.delhi.gov.in/itinizamuddin/placement).
The Delhi institution page does not state the placement denominator.
The PIB survey outcome and STT placement rate describe different populations
and must not be compared as equivalent. These are dated published claims,
not independent findings.

## Review and persistence

The server stores records, queue and private drafts in the
`skillOutcomeVerification` Firestore collection. Direct client access is
denied by the repository's default-deny Firestore rules. Configure
`CLERK_SECRET_KEY` and `FIREBASE_SERVICE_ACCOUNT` for server operation.
Clerk's server-read public metadata must contain role `admin` for maintainers.
Demo accounts cannot use privileged or private server operations.

Imports validate source hosts, fields, dates and stable IDs. Identical
imports are idempotent. Revisions retain identity and enter independent review.
Published revisions increment the version and preserve the previous record
and reason. Public history omits reviewer identifiers. Server audit documents
retain a hashed actor identifier. Corrections are structured and do not publish
private notes or evidence. The per-account mutation limit is 20 per minute,
enforced with a Firestore transaction.

The queue and public history are each bounded at 200 entries. Before reaching
the limit, an operator must archive reviewed history and closed queue entries
to an access-controlled audit store and preserve stable IDs. This version does
not automate archival or scheduled source checks. Failed writes are surfaced
to the user.

## Privacy and retention

Signed-in drafts and one private PNG are scoped to the verified account.
The server validates PNG extension, MIME type, size, signature, dimensions,
chunk lengths and CRCs, and removes ancillary metadata. It does not decode or
malware-scan image content. Only the owner can retrieve the stored PNG.
Upload limit is 128 KiB. Do not upload personal information. Evidence is not
shared with reviewers or included in public reporting.

Draft and evidence access expires after 30 days. Configure Firestore TTL on
`skillOutcomeVerification.expiresAt` to delete expired documents, including
rate-limit records. TTL deletion is asynchronous. Without TTL, an operator
must delete expired documents. Users can delete their draft and evidence
immediately through the workspace. Optional local recovery stores comparison
fields under an account-specific browser key and excludes notes and action
text. Remove the local copy on shared devices. Browser storage is not an
authentication boundary.

## Deployment, migration and rollback

The initial schema is version 1. Deploy the route and handler together with
the existing default-deny rules. Verify Clerk, Firestore and TTL configuration
in the target environment before enabling writes. If the API is unavailable,
the interface shows bundled dated references and disables no safety checks.
To roll back, revert the feature route and dispatcher changes. Preserve the
collection for controlled audit and retention cleanup. Do not restore older
records over newer versions without an audited migration.

## Verification

Run the focused feature and API tests, the Learn navigation and Navbar tests,
ESLint on the changed modules, and the production build. API tests use an
in-memory Firestore substitute. Live Clerk and Firestore integration requires
configured credentials and remains a deployment check.

A local Node benchmark of 100 searches over 1,000 synthetic records took
approximately 28 ms on the development machine. This is a local observation,
not a production latency guarantee. The feature uses a lazy route and no
third-party requests until the user opens an official link.

The existing Services SSR regression suite fails in
`applicationChannelDirectory.js` when matched channels lack a `services`
array, and its empty-state assertion also fails. That unrelated module is
unchanged by this feature.

### Manual checks

- Search by jurisdiction and claim type, then reset. Results should match all
  selected filters and return to the full list.
- Compare PMKVY STT with a different denominator. The result should be
  uncertain. Matching the stated scope permits a descriptive difference.
- Navigate by keyboard and review a generated summary before exporting.
  Source citation and date should remain present.
- Sign in as two accounts. Neither should retrieve the other's draft or PNG.
  An ordinary account must not approve a correction.
- Submit a correction and review it with a separate administrator. Verify
  the version, reason and prior source in published history.
- Disconnect the network. Bundled references should remain readable and
  server actions should report failure without claiming submission.
