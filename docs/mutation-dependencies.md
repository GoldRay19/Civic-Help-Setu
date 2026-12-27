# Parcel mutation dependencies (#6203)

Open /land-mutation-planner and expand the land record case preparation worksheet. It shares the original event tracker, source freshness checks, consent model and print flow. No additional account, backend or storage schema is needed.

## Content review

Revenue content maintainers should review the links in src/data/mutationDependencies.js at least every 90 days and whenever an office changes its instructions. Check the exact service heading and jurisdiction with another reviewer. Basundhara covers inheritance, registered transfers, undisputed partition and legacy updates. The Assam revenue memorandum covers certified copies. The South Delhi service page describes agricultural records only. Never extend those instructions to another district or urban property type. Existing Maharashtra and Uttar Pradesh references remain in landMutationPreparation.js. Generic comparison prompts and court preparation are editorial suggestions.

Add the exact HTTPS host for a supported state in dependencyHosts in src/services/landMutationPreparation.js. Append a snapshot with the stable id, jurisdiction matching the state selector, sequential version starting at 1, authority, title, url, published, effective, verified, status, overview, cases keyed by CASE_TYPES and optional notice. Use YYYY-MM-DD or null for unpublished publication and effective dates. Review dates are required. Keep earlier snapshots. Use reviewed or corrected after verification, conflicting for unresolved disagreements, unavailable for a broken source and superseded for withdrawn instructions. Record the reason in the review commit. Only the latest fresh reviewed or corrected entry can supply guidance. The client loads bundled content and cannot detect a remote outage automatically.

## Privacy and verification

No uploads or reference numbers are necessary. Receipt dates, selections and checklist positions save only with existing device consent. Preserve the order of existing checklist items when adding new prompts. The draft remains in memory but can appear in exports. Review the previewed text and remove identifiers before downloading or printing. Delete saved worksheets on shared devices.

Run the MutationPreparation, landMutationPreparation, LandMutationCasePlannerPage and landMutationCaseService Vitest suites. At 360px and desktop width, use Enter on the worksheet and Tab to the state selector. Select Assam and inheritance, check a document and add a receipt date. Switch to Delhi and gift. Expect a separate South Delhi scope and proclamation, cleared selections and no previous receipt. Print with the worksheet button and check the source citations. Use an empty or rejecting test loader to check recovery. Test corrections with a new version and ensure prior instructions disappear.
