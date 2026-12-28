# Welfare continuity after a move (#5237)

## Resident journey

Open **Welfare services after an interstate move** from Learn at `/learn/welfare-continuity` or from the migrant welfare guide. Anyone can use the planner without signing in.

1. Choose different departure and arrival states or union territories. Central records appear for every valid pair. Departure and arrival records follow the direction of travel. Check district names before using local instructions.
2. Search by a scheme name, abbreviation or plain words. Filters intersect. A publication cutoff excludes undated pages. Reset filters to recover all routes for this move. Follow the source or a related route to check the distinction between access, updating a record, requesting a transfer and making a new application.
3. Add services and check address evidence, documents, existing acknowledgements and the procedure with each office. Keep originals private. The planner cannot apply, transfer a benefit, decide eligibility or send reminders.
4. Record enquiry, follow-up and reply dates manually. A reply and all four checklist items allow completion. An enquiry can reopen a completed plan. Undo reverses the last event. Dates use the India calendar, in order through today, with at most 30 entries per service. Reminders may be future dates.
5. Review the preview before printing or saving. Clear the plan to switch moves. Reopen a saved plan locally to continue. A changed or missing version requires rebuilding against current guidance. Keep the original copy for comparison.

The planner holds moves in memory. Leaving, reloading, switching accounts or clearing discards the active plan. No household identifiers, documents or case narrative are needed. Downloads are unencrypted. Keep them private and delete unwanted copies on the device. Only a UTF-8 planner JSON file (application/json, up to 64 KiB) is accepted locally. Schema 1 carries the pair, service IDs, versions, checklist keys, event kinds and dates, reminders and source citations. The importer validates the structure, replays the timeline and rebuilds citations from the catalogue. It never follows imported URLs. It sends no files to the server.

## Coverage and ownership

The civic content team owns `src/features/welfareContinuity/catalog.js`. The initial selection covers [ONORC](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1881527&lang=2&reg=3), [e-Shram](https://www.eshram.gov.in/faqs), [PMUY](https://www.pmuy.gov.in/faq.html), [Delhi ration cards](https://fsd.delhi.gov.in/fs/ration-card), [Delhi social welfare](https://socialwelfare.delhi.gov.in/social/financial-assistance-welfare-scheme-details-and-notifications-etc), [Maharashtra pension enquiries](https://sjsa.maharashtra.gov.in/en/scheme/indira-gandhi-national-old-age-pension-scheme/) and [Mumbai Suburban](https://mumbaisuburban.gov.in/en/sanjay-gandhi-yojana/). Local coverage is incomplete. A missing route, similar scheme name or application page cannot establish continuity or require reapplication.

- Register the issuing authority with its state or India and exact official host. Give each route a permanent lowercase ID, side, optional locality, type, plain-language preparation task and optional related ID. Check both directions of travel. Keep referrals within visible scope and avoid cycles.
- Record a dated snapshot with source title, official HTTPS URL, explanatory text and explicit status. Use `confirm` when uncertain and `published: null` when the page supplies no publication date. Never substitute the review date. Append consecutive versions with the previous number and retain earlier wording and dates. A later publication can clarify an earlier source without superseding the law. Git preserves edits to the route itself.
- Before merge, a maintainer must verify new records against the issuing office. New records with no stored review start listed. Recheck every 90 days and immediately after a reported change. Beyond day 90, conflicts, unresolved reports, withheld entries and unavailable review data all require confirmation. Refresh after reconnecting. Freshness is based on manual reviews, with no automatic remote link probe.
- Test malformed dates, conflicting IDs, dangling relationships and cross-state routing before deploying the catalogue and API together. Content changes invalidate existing stored approvals by digest. Correct the source via reviewed code changes and verify the new version in the planner.

## Review service and operation

Use the existing server environment with Firestore Admin (`FIREBASE_SERVICE_ACCOUNT` JSON) and Clerk (`CLERK_SECRET_KEY`), kept server-side. Vite alone can show the bundled directory with an unavailable review warning. Keep direct client Firestore access to the review collection denied. In the loaded page, checklists and exports work through loss of connectivity. A cold offline load is not guaranteed.

`GET /api/welfare-continuity` returns public review states. `POST` accepts only id, version, revision, action and reason. Anyone can submit a broken link, change, conflict or reconsideration request. These site reports are unverified. They never open government cases. Reviewers inspect flagged listings in the directory, consult the authority and withhold disputed guidance or explicitly verify the listing. Only a server-verified admin in scope (state, local jurisdiction, India for national records, or global wildcard) can publish or withhold. A 409 requires refreshing the revision. After a timeout refresh before retrying. Respect Retry-After on 429. Limits are 60 reads and 12 writes per client per minute per server instance. Use gateway limits across replicas.

Firestore creates `welfareContinuityReviews/{id}` on the first change. Atomic updates retain immutable `events/{revision}` with prior state, reason, time, source digest, retry fingerprint and a pseudonymous actor. Public responses omit internal audit data. Restrict audit reads to operations staff. Repeated pending reasons and identical retries do not create extra decisions. No existing collection migration is required. Back up the collection including subcollections before schema changes. Version future file readers and preserve schema 1. Roll back the client and API together, retaining review history and rechecking any digest mismatch.

## Verification

Run from the repository root after installing dependencies.

```sh
node_modules/.bin/vitest run src/features/welfareContinuity tests/welfare-continuity.test.js src/features/buildingCertificates tests/building-certificates.test.js tests/municipal-checklists.test.js src/learn/LearnRoutes.test.jsx src/services/migrantWelfarePortabilityService.test.js src/pages/MigrantWelfarePortabilityPage.test.jsx api/_lib/handlers/migrant-portability-source-reviews.test.js
npm run build
node tests/welfare-continuity-browser.mjs
```

The browser test uses a production preview on localhost port 45237 and a synthetic review store. Set CHROME_PATH to the local Chrome executable outside the macOS default. Automated checks use test identities and do not verify production credentials.

For release QA, use keyboard and a screen reader at phone, tablet and desktop widths and 200% zoom. Check visible focus, announced empty results, review errors and checklist updates. Try Delhi to Maharashtra and reverse it. Verify that Mumbai Suburban is clearly scoped. Disconnect after loading, save a reviewed plan, clear and reopen it. Confirm no move or reminder appears in network requests. Check print preview both before and after consent. In staging, submit a conflict, verify an out-of-scope admin is refused, then withhold, appeal and recheck as an authorised reviewer. Confirm one audit event per change and no private plan data in Firestore.
