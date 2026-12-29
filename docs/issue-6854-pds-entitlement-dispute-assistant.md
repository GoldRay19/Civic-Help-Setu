# PDS portability and ration entitlement dispute assistant

Issue #6854

## Entry and scope

Open `/learn/pds-portability-entitlement-dispute-assistant` from Learn. The navigator brings together preparation for record corrections, household changes, portability failures, denied transactions and grievance follow-up. Existing portability and household guides remain available separately.

This is an information aid. It does not access live ration records, determine entitlement, submit grievances or guarantee an outcome.

## Routing and data flow

The user selects an issue and issuing State/UT. Portability and transaction disputes also ask for the transaction State/UT. For grievance follow-up, the user selects which state handled the grievance. The routing state determines the primary reference. Issuing-state references remain available for cross-state cases when listed.

The catalogue contains national references, selected state references and district examples for Hassan and Kalaburagi in Karnataka. Other districts and states use the national directory and require confirmation of the responsible district officer through the state department. The directory is a starting point and does not establish a person's eligibility. The Department of Food and Public Distribution FAQ describes district grievance officers and appeals against their orders to the State Food Commission. Local procedures and channels must be checked with the relevant authority.

Selections and checklist progress stay in component memory. There are no uploads, free-text fields, account requests, server submissions or persistent drafts in this workspace. A downloaded or printed summary is created only on request and contains fixed choices and reviewed source citations. External official sites have their own data handling practices.

## Source maintenance

`src/features/pdsEntitlementDispute/catalog.js` records the authority, jurisdiction, URL, catalogue version, verification date, status and optional publication and effective dates. A catalogue version describes the link record, not a statutory notice. Unknown dates remain unrecorded. The shared source evaluator validates official HTTPS URLs and dates and flags stale, incomplete and conflicting records. Records older than their review window are withheld from current links and exports.

Maintainers should open each official page, confirm its scope and current availability, update the verification date only after review, and increment the catalogue record version for material changes. Mark conflicting or unavailable records accordingly. Check state and district mappings and run the focused tests before release. The directory and source links are not live availability checks.

Users can report incorrect guidance through the linked project issue tracker. Include the public source URL and general jurisdiction only. Never post card numbers, identity documents, OTPs or grievance evidence.

## Verification

Run `npm test -- src/features/pdsEntitlementDispute src/learn/LearnRoutes.test.jsx`. Check a Maharashtra correction, a Delhi-to-Karnataka portability failure in Hassan, a grievance handled in Tamil Nadu, and an unlisted state or district. Check keyboard focus, reset, offline messaging, stale records, print and download. No action should submit a grievance.
