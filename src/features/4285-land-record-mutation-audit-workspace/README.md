# Land record mutation audit and objection preparation

## Integration and boundaries

The existing #4285 workspace was available at `/learn/land-record-mutation-audit-workspace` through the automatically discovered Learn route. It already provided a browser-local chronology and text export. #4305 extends that route rather than creating a duplicate. Related mutation follow-up and Odisha guides remain separate.

Residents can select a jurisdiction, record a chronology, compare their own copies with recorded status, inspect elapsed time, select references, complete a checklist and edit a dated objection preparation summary. A resident can request review of a source using a predefined reason. Authorized maintainers review source status and pending corrections. The output is a preparation aid. It does not decide title, verify ownership, calculate statutory deadlines or submit an objection.

## Sources and scope

The catalog in `catalog.js` contains versioned navigation references, with stable IDs, issuing authorities, jurisdiction, applicable stages, URL, publication date when provided and date checked. The initial references are [Department of Land Resources](https://www.dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa), [Odisha revenue services](https://odisharevenueservices.nic.in/LandRecordServices.html), [Odisha Bhulekh FAQ](https://bhulekh.ori.nic.in/FAQ.aspx), [Uttar Pradesh BhuLekh](https://upbhulekh.gov.in/bhulekh/) and the [Khordha district directory](https://khordha.odisha.gov.in/en/directory/contact-directory). The landing pages do not supply a publication date used by this catalog. Unknown dates remain unknown. The check date records a navigation review and does not establish the legal applicability of a procedure.

State and local offices determine the applicable process. The central reference gives programme context. Odisha references provide navigation to its revenue service and record portal. The Khordha directory is shown for that district only. The Uttar Pradesh reference covers record navigation only. Other states, local offices, objection channels and appeal deadlines must be confirmed with the authority. Stage descriptions are explanatory and do not establish a mandatory sequence. No fees or statutory time limits are inferred.

## Model and review

`engine.js` validates dates, HTTPS government URLs, stage references and duplicate IDs. Search matches all words against ID, title, authority, jurisdiction, category and stages, combines filters and sorts by ID. Portal references need review after 30 days and guidance after 90 days. These are editorial intervals. Stale, conflicting, unavailable, retired and pending references are labelled. Offline references are marked as needing review.

The API at `/api/land-mutation-audit` exposes a public catalog and structured correction requests. The latter contain a source ID and reason only. It uses per-instance rate limiting, which is not a distributed abuse guarantee. Maintainer queue and decisions require a verified Clerk administrator and matching jurisdiction on the server. A wildcard administrator can review all jurisdictions. Firestore transactions check the expected revision and any linked pending correction, then write the decision and audit entry together. Reviewer identifiers are restricted to the authorized audit response.

Maintainers verify the actual source before approving and record the verification date and reason. Revise marks a record as needing review. Retire removes its approved status. For URL or scope changes, update the catalog in a reviewed code change, increment the source version and verify the new source. An older server overlay cannot approve a changed source version. Review collections are `landMutationSourceReviews`, `landMutationSourceCorrections` and `landMutationSourceAudit`. Existing Firestore default-deny rules block direct client access. Configure Clerk and Firebase Admin for live review operations.

## Privacy and storage

Case text and evidence descriptions stay in memory unless the user explicitly saves a local draft. Local drafts are scoped by signed-in user ID or guest and remain on the device until cleared. Browser storage is not encrypted or protected from someone with access to the browser profile. Guest users can restore the previous workspace key; clearing a guest draft also removes that key. The application does not upload evidence files or send case text to the review API. Keep originals privately. Automated text checks are limited and cannot reliably detect names, addresses or all credentials. Review and redact before exporting. No analytics contain case content.

## Manual verification

1. Open the Learn route and choose Odisha. Expand the workflow and check scoped references. Choose an unlisted jurisdiction and confirm no Odisha objection channel is suggested.
2. Add dated events with a difference observed. Confirm elapsed days are shown without a statutory deadline. Try a future date or an identity number and confirm rejection.
3. Select references, filter and reset. Save and restore a draft on the same account. Switch accounts and confirm the other draft is not shown.
4. Prepare a summary, edit it and confirm the review checkbox resets. Review again before downloading or printing. Confirm citations, dates, observations and checklist are included.
5. With a verified administrator, load the queue, review a source and resolve a linked correction. Try a stale revision and a different jurisdiction. Confirm rejection. Disconnect the network and confirm bundled references are marked for review.

Run the feature engine and workspace tests, API tests and Learn route tests before deployment. Live Clerk, Firestore and official portal availability require environment verification.

## Deployment and rollback

No destructive migration is required. The new review collections are server-only and existing drafts are read only through an explicit guest restore. Revert the #4305 changes to restore the prior workspace and remove the API route. Preserve review and audit collections according to the deployment retention policy. Exported summaries remain independent of the application.
