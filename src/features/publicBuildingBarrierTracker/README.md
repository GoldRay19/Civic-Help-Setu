# Public building barrier tracker

The workspace is available at `/nsoc26-guides/5442` through the guide catalogue.
It helps residents prepare enquiries and keep a local record. It does not
certify a building, determine a legal violation, submit a complaint, or record
an official decision. Status changes are explicitly user reported.

## Sources and jurisdiction

The national reference is a discovery document from the Department of
Empowerment of Persons with Disabilities. The Maharashtra entries in
`JURISDICTION_REFERENCES` link to the state commissionerate and the general
grievance portal. Confirm that the building operator and grievance category
actually cover the issue. Other states and districts require local
confirmation. User-entered source references remain unverified even when their
URL passes validation.

The feature maintainer should review the linked pages at least every 90 days
and whenever a notice changes. Update the checked date only after checking the
page. Record publication and effective dates when available and leave them
unknown otherwise. Add new jurisdiction entries only after confirming the
issuing authority, scope and official URL. The current URL validator accepts
HTTPS links on gov.in and nic.in without query strings or fragments. Other
official domains require a reviewed validator change.

## Data and privacy

Entries live in page memory until the user explicitly saves a copy in browser
local storage. Saving again replaces the local copy. Clearing the browser copy
and clearing the page workspace are separate actions. Anyone with access to
the browser profile may read a saved copy. Exports require a review
confirmation and include user entries and source references. The tool accepts
no files, credentials or identity documents. Text checks reject common
identifier patterns but cannot detect every sensitive detail. Users should
review all text before saving or sharing.

The versioned local record is replayed through the form validators when loaded.
Unsupported or malformed records are rejected and can be cleared. There is no
server migration or account synchronization. To roll back, remove the guide
registration and feature files. Existing browser copies remain until users
clear browser storage.

## Verification

Run the feature tests with
`npx vitest run src/features/publicBuildingBarrierTracker`.
For manual review, open the guide on a narrow and a wide viewport. Navigate
the forms, checklist, source links and review controls using the keyboard.
Confirm that a screen reader announces labels, errors and status messages.
Record an observation and a dependent commitment, then confirm the dependency
blocks progression until its earlier action has closure recorded. Save,
reload, clear the browser copy, and confirm the export remains disabled until
reviewed. Check an unlisted state and an old source date for clear warnings.
