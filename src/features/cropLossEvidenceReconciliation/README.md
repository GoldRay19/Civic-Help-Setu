# Crop-loss evidence reconciliation

This workspace helps residents compare their own crop-loss evidence with an
assessment or response. It is a preparation aid, not a claim filing, insurance
decision, compensation calculation or official finding. The existing crop-loss
compensation tracker covers general reporting and remains available separately.

## Journey and boundaries

1. Select a state, optional district and municipality, and either insurance or
   disaster relief. The two routes may overlap in time but have separate
   authorities and rules. Selecting a location does not establish coverage.
2. Compare evidence availability and the crop, area, date and cause descriptions
   in the records. Mark differences for clarification. These prompts do not
   establish a mandatory document list or decide the merits of a claim.
3. Enter only known dates for notifications, acknowledgements, assessments,
   responses and follow-up. Dates are user notes. Corrections append to the
   local edit history. Missing dates may be left blank.
4. Review and explicitly confirm before printing or downloading the text
   summary. Use the linked official channel to contact the authority. Nothing
   is submitted to a government or insurer by this workspace.

The draft is in memory by default. Optional recovery uses session storage in
the current browser tab, which can be read by someone using that browser.
Clear the draft on shared devices. Exports include the entered location,
dates and observations. The workspace accepts no document uploads, account
credentials, identity numbers, exact coordinates, payment details or case
narratives. Keep original evidence privately.

## Sources and schema

The catalog in `catalog.js` contains links to the
[PMFBY guidelines index](https://www.pmfby.gov.in/guidelines),
[farmer claim information](https://www.pmfby.gov.in/farmerClaim), and
[Maharashtra relief and rehabilitation information](https://rnr.maharashtra.gov.in/en/relief-and-rehabilitation-dbt/).
The first two are national starting points, not evidence of district enrolment
or a particular season's coverage. The Maharashtra page describes a separate
relief process. Other states and districts require their own verified sources.
Unknown publication and effective dates are deliberately null. No current
deadline, fee, entitlement or individual status is inferred.

Each record has a stable ID, integer version, route, type, state, optional
district and municipality, authority, status, source title and HTTPS URL,
publication and verification dates, and optional effective and expiry dates.
The jurisdiction must match the location hierarchy and the authority's
approved hosts. The model rejects invalid dates and duplicate IDs or versions.
Previous metadata snapshots belong in the catalog's `archive` array with
the same ID and sequential versions. Links may point to pages that have since
changed. Broader references remain
visible with narrower filters and retain their original jurisdiction labels.
Local references require an explicitly configured authority host.

The server stores source flags and editorial decisions in
`cropLossEvidenceSourceReviews`, with immutable revision events under each
record. Repeated commands are idempotent and conflicting revisions require a
refresh. Public flags contain only catalog ID, version, revision and a reason.
An active Clerk administrator with an explicit matching jurisdiction or
explicit global scope can publish or withhold. Role and scope are checked on
the server. The audit stores a hashed reviewer identifier, not contact details.
The endpoint uses the shared request limiter. Deployments needing a global
rate limit should configure one at the gateway.

## Maintenance

The feature maintainer owns the catalog. Review primary authority pages at
least every 90 days and when a new season or notification is published.
The interface marks older checks stale. Confirm state, district, season,
document scope and official publication dates before adding local material.
Check links manually, record the actual verification date and leave unknown
fields null. Do not replace old source information without retaining the
previous version in version control and incrementing the record version.
Reviewers can flag, withhold or recheck a source in the interface. A changed
catalog digest is withheld until reviewed. Reports are source flags, not
official complaints. Review the Firestore event history for corrections and
retain it under the deployment's audit retention policy.

The API uses the existing Firestore Admin and Clerk configuration. Without
these services, review writes fail safely and the directory displays the
review-service warning. There is no automatic external ingestion, claim
status integration or verification of an individual assessment. Changes are
catalog releases; archive previous snapshots and set `previousVersion` when
incrementing the version. Review provenance before deployment. Roll back a
release through version control and recheck any withheld review revisions.

## Verification and manual QA

Run the feature model and workspace tests, the source-review API tests and
the Learn route regression test with Vitest. The API tests use an in-memory
transaction adapter and do not replace deployment testing against Firestore
and Clerk.

- On a narrow and wide screen, open the Services entry, choose a state and
  route, compare evidence, enter dates and review the summary.
- Use Tab and Shift+Tab through controls. Verify visible focus, labels,
  progress and status announcements with a screen reader.
- Try a future date, reversed dates, a numeric district, an empty search and
  a state with no relief reference. Confirm clear recovery instructions.
- Enable session recovery, reload and restore, then clear the draft. Confirm
  export requires review confirmation and contains no identity credentials.
- Disconnect the network and retry after reconnecting. Check that source
  review failures do not appear as official status.
- With a configured test deployment, submit a source flag, review it with
  an in-scope administrator, and verify that other scopes are denied and
  retries do not create duplicate audit events.
