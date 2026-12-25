# Anganwadi monitoring · #4308

## Before implementation

AnganwadiCalendarWorkspace at /anganwadi-calendar and /anganwadi-services uses /api/anganwadi-calendar. anganwadiCalendarService separates official and community centre updates and checks freshness and child privacy. upAnganwadiService covers UP concerns and anganwadiNutritionService explains nutrition. Inspection found no combined cross-state schedule comparison, evidence inventory and reviewed hand-off in these flows.

Caregivers and community volunteers enter from the calendar or Learn, check the local schedule, record a dated observation, review next steps and take a private checklist to the relevant office. Maintainers review public source corrections only. No case filing, medical advice, eligibility assessment or public incident feed.

## Ownership and limits

Learn loads /learn/anganwadi-supply-monitor. The catalogue in src/features/anganwadiSupply/catalog.js contains six version 1 records. The Ministry guidelines describe the 2021–26 framework only. Check current distribution, stock, dates and quantities locally with the worker and supervisor. Confirm clinical sessions with the public health team. Himachal Pradesh lists 1100 and Uttar Pradesh offers Jansunwai for registration and tracking. These general grievance channels require users to confirm departmental routing. Other states have no verified destination here. No live centre feed or guaranteed resolution time.

Service maintainers check linked departmental pages every 30 days and framework references every 90. UTC dates mark checks. Unknown publication dates remain null. Validate authority, URL, state prefix and same-state next step. Keep stable IDs, change content by reviewed PR with reason, reviewer and date, and refresh checked only after rechecking. Identical imports collapse and conflicting IDs fail validation. Review approval alone cannot renew a stale date.

The public correction form accepts fixed reasons only. Review the filtered queue via /api/anganwadi-supply-monitor with existing admin credentials scoped to the state or global. Request revision, approve after correction, reject invalid disputes or permanently retire a destination. Conflicting revisions require a refresh. Firestore anganwadiSupplyReviews/{id}/events/{revision} records the snapshot, reason, timestamp and authenticated reviewer when available. Keep these collections server-only. Confirm direct client access is denied before rollout. The in-process guard allows 12 writes per client per minute. Use gateway limits for distributed traffic. No existing schema migration. Roll back the feature commit and retain audit records under the deployment retention policy.

## Verification

1. From the calendar follow the review link. Tab across filters. Search HP and awc, then select Other state and verify the unavailable message. Reset to see six entries.
2. Compare unavailable service with an available centre account. Expect a neutral clarification prompt. Reject a damaged PNG, preview a redacted PNG and check network traffic for zero evidence transfers. Only the current page holds drafts. Downloads are unencrypted and remain until removed by their owner.
3. Review, save, clear and restore in the same state. Verify citations are rebuilt, fresh review is required and another state rejects the file. Switch accounts to check isolation. Print only after review.
4. Disconnect after loading or simulate HTTP 503. Expect uncertain review status and usable local guidance. Reconnect and refresh. Check anonymous decision denial, a scoped admin revision and duplicate conflict in staging.

Local validation used an isolated source copy, mocked review storage and identity, 43 passing tests across 10 suites, and a production build (navigator JS 7.82 kB gzip). Chrome at 360, 768 and 1280 px showed no feature overflow or scoped axe violations after restore. Screen-reader walkthrough and deployed permission checks remain manual.
