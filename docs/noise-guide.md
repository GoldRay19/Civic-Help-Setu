# Local noise notice guide (#6117)

In /noise-pollution-workspace select Open Goa notice guide. The guide compares one local clock time with a published list. It cannot establish permission, a violation or an applicable noise limit. The existing curfew and complaint tools remain separate.

## Editorial review

The source editor checks three Goa records in src/features/noiseGuide/sources.js.

- [Special-day notice](https://dip.goa.gov.in/govt-permits-loudspeakers-in-night-hours-on-special-days/) dated 7 April 2026. Verify each named occasion, date and condition against the release and check for subsequent local orders. The first listed occasion is the first comparison date. Dates are inclusive. Clock ranges use IST, include the start and exclude the end. Split any overnight range at midnight. Never treat a match as an individual permission.
- [Time Bound Services](https://dpg.goa.gov.in/time-bound-services/) identifies offices involved in processing sound permissions. Verify the location and actual issuer locally.
- [CM Helpline](https://cmhelpline.dpg.goa.gov.in/) provides a general pollution grievance channel. The two directories have unknown publication and effective dates, shown as incomplete.

Review before each relevant event and within 30 days. The guide checks freshness when opened. Stale records suppress summaries and time comparisons. Preserve IDs, append a sequential version with UTC check time, reviewer role and reason for changes. Use null for unknown dates. Mark inaccessible links unavailable, disagreements conflicting and pending checks unverified. Prior versions become superseded. Keep Git review and merge history for attribution. Public users cannot publish edits. One record per scope is supported. Adding a different jurisdiction requires separate scope, official host, clock rules, UI labels and tests.

## Privacy and verification

Only explicit Save writes a single browser draft. It contains dates, clock time, selected checklist items, predefined actions and source version keys. Changes to keys invalidate recovery. Clear draft removes the saved copy. Printed summaries include personal entries. No upload, government submission or live permission lookup occurs.

Run Vitest for src/features/noiseGuide, src/pages/NoisePollutionWorkspace.test.jsx and src/services/noisePollutionStorage.test.js. With a fresh source, check 25 December 2026 at 21:59, 22:00 and midnight. Only 22:00 matches. Verify keyboard order, blocked storage, narrow layouts, retry after a failed load and printing with URLs. Never advance verification dates just to enable comparison.
