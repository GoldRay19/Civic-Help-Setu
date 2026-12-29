# Public training centre outcome disclosure explorer

Issue #5624 adds a Learn workspace at `/learn/training-centre-outcome-disclosure`. It lets residents inspect published course outcomes by provider and period, compare definitions, and export cited evidence. It does not certify providers, rank centres or predict individual placement.

## Existing coverage

The placement-cell disclosure viewer in `src/data/nsoc26-guides/public-placement-cell-outcome-disclosure-viewer.js` provides a general institutional review checklist. The skill training accessibility directory covers schedules and cancellations. Neither provides a source-linked timeline of district training centre course outcomes.

## Sources and scope

The initial catalog covers two Delhi government ITIs. The [Nand Nagri placement page](https://nniti.delhi.gov.in/nniti/placement) publishes separate exam and placement columns for multiple years. The [Arab Ki Sarai placement page](https://itinizamuddin.delhi.gov.in/itinizamuddin/placement) publishes enrolment and placement percentages without a stated placement denominator. The [Delhi Directorate institution list](https://tte.delhi.gov.in/tte/govt-industrial-training-institutes-itis) identifies both as government ITIs.

Figures are transcribed as published claims. The source does not establish unique placed persons, completion counts, current employment or a common methodology. Exam appearances and eligibility are labelled as table columns. Page update dates are distinct from publication dates and reporting periods. Missing values remain null. Other states and districts are outside the initial catalog.

## Data model

`catalog.js` contains authorities with jurisdiction and source host, versioned documents with authority references, publication and effective dates when available, retrieval timestamps and source review dates, and versioned disclosures with stable IDs, course, reporting period, counts, denominator labels, reported percentages and methodology. Unknown dates and values are null. `engine.js` validates references, dates, source hosts and numeric fields. Duplicate logical disclosures are marked conflicting. Refreshes with the same ID and version are idempotent; changed content at the same version is sent for review. Older versions do not replace newer versions.

The 180-day review interval applies to source checks. A recently checked page can still describe an old cohort. The explorer preserves the reporting period and never treats a page update as a new outcome period. Comparisons require matching course, period, denominator and methodology, with usable counts. No ranking is calculated.

## Editorial update process

1. A maintainer opens the institution's original placement table and confirms the course, period, columns, jurisdiction and exact values. Check the Directorate listing for institutional ownership.
2. Record the retrieval timestamp, review date, source page update and publication or effective dates if actually stated. Increment the document and disclosure versions for material changes. Preserve stable IDs for the same claim.
3. Review the queue for missing definitions, conflicting claims, stale sources and unusual counts. Keep disputed records marked `conflicting` or `unverified`; mark withdrawn records `retired`. Record the reason, changed fields, source and reviewer in the pull request. A second maintainer reviews the change before merge. Git history and pull request review provide the audit trail.
4. Run the feature tests and lint. Publish only source-supported claims. Corrections go to the institution through its official site; the explorer does not submit a complaint.

The queue is a read-only review aid. Catalog updates require repository review and merge permissions. No public write endpoint or file upload is provided. Observations are predefined, unverified and held in page memory. The user can review the editable export before downloading. No personal records are needed.

## Verification and rollback

Run `npx vitest run src/features/trainingCentreOutcomes` and `npx eslint src/features/trainingCentreOutcomes src/learn/routes/training-centre-outcomes.js`, then `npm run build`. Tests cover source validation, jurisdiction matching, conflicting versions, stale records, filters and export review. For manual review, filter by period, select two incompatible records, and verify the comparison warning. Check the source links and download a reviewed bundle.

The catalog is static and no database migration is required. Revert the feature commit to roll back the route and catalog. Browser sessions contain no persisted drafts.
