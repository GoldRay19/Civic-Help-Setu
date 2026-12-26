# Domestic worker support navigator · #4333

## Domestic worker welfare and minimum-wage source additions · #3784

The Learn navigator extends the existing domestic-worker route; no second page or route is introduced. `src/features/domesticWorker/catalog.js` distinguishes national e-Shram and legal-aid references, state welfare-board information, wage-office contacts, and wage-notice references. Board registration, general labour protections, and wage notifications are separate topics; one does not establish the others.

The wage-notice records deliberately display no wage figures:

- Delhi Labour Department's minimum-wage page lists an order dated 15 April 2025, effective 1 April 2025, for scheduled employments. The page does not confirm domestic-work coverage, so the navigator marks applicability unconfirmed and links the source for the user to check occupation and area. Source checked 25 December 2026: `https://labour.delhi.gov.in/labour/current-minimum-wage-rate`.
- Maharashtra Labour Department's Government Resolutions index lists a domestic-worker minimum-wage notice dated 30 December 2011. Its current rate, effective period, and later amendments are not confirmed in this navigator; it is labelled a historical reference. Source checked 25 December 2026: `https://labour.maharashtra.gov.in/en/publication/gr?page=15`.
- The Maharashtra Labour Department page identifies the state-level Domestic Workers Welfare Board. It does not establish an individual worker's eligibility or current benefit. Source checked 25 December 2026: `https://labour.maharashtra.gov.in/en/node/1195`.

Delhi and Maharashtra are the only state/UT wage-notice jurisdictions indexed in this release. Other jurisdictions show an explicit coverage gap. Do not copy a rate across states, assume a generic schedule applies to domestic work, or use the historical Maharashtra notice as a current amount. Maintainers should add a wage record only after checking the original authority notice, occupation scope, geography, publication date, effective period, and subsequent amendments.

Run the focused coverage tests with `npm exec vitest run src/features/domesticWorker/catalog.test.js src/features/domesticWorker/Navigator.test.jsx src/features/domesticWorker/reviews.test.js`. The tests cover dated source rendering, state gaps, stale status, and a changed-notice conflict under an existing record ID.

## Repository inspection and scope

At bf2820f5c a search for domesticWorkerWelfareService found only the service and its tests. The welfare hub document and domesticWorkerWelfareData describe state entitlements, while EShramGuide covers a single service. No domestic worker route existed in Learn. Reuse the Learn route registry, LanguageContext, optional AuthContext, Clerk approval actor, rate limiter and Firestore Admin helper. Do not repeat unsupported wage amounts, deadlines, eligibility or charges from legacy data.

A worker or trusted helper opens Learn → Domestic worker support, selects the place of work, searches topics, checks the source, prepares a private dated plan and reviews it before saving. Hand off registration and welfare searches to the Ministry, legal assistance to NALSA and district legal services, and wage routing enquiries to the appropriate labour office. A referral does not decide jurisdiction or entitlement. No filings, employer contact, public case tracking or evidence collection by the server.

## Sources and ownership

The labour content maintainer owns `src/features/domesticWorker/catalog.js`. Each v1 row has a permanent ID, IN/DL/MH authority mapping, topic, source title, government URL, issuing authority, publication date (null when absent), check date, review interval and a separate editorial tip. URLs in that file are the provenance register. Check the original pages and district coverage before changing them. Check wage contacts every 30 days and national pages every 90. Publication dates are unknown. Never substitute a footer update date. Keep the date unchanged on an unconfirmed check. Stale records should be used only to seek confirmation. No state wage rates or domestic work coverage determinations are included.

For an additional jurisdiction, extend the area label and domain allowlist, work location selector and routing tests. Reimport by ID. Exact duplicates collapse and conflicting versions fail validation before publication. Use a reviewed source change with a dated reason in Git, then an administrator decision. Never repurpose a retired ID.

## Moderation

Deploy with the existing CLERK_SECRET_KEY and FIREBASE_SERVICE_ACCOUNT. Firestore's existing default deny protects the new workerSourceReviews collection and events subcollections. Browser access goes through /api/domestic-worker-support only. Requests that cannot reach storage fail closed. The embedded directory is a reviewed snapshot, so offline copies may lag retirement. Remove retired links from the next catalogue release as well.

Choose a jurisdiction and topic. A worker can report one of four fixed reasons. The public status is an unverified flag. Clerk admins use the review queue checkbox, check the source and supply a non-personal reason. Select India for national cases, Delhi or Maharashtra for state cases. The server verifies admin and jurisdiction (* or exact code). Reject an unsupported dispute, revise when source changes are needed, approve after checking, or retire permanently. The queue shows pending and revise items. The audit event records the prior source snapshot, decision, reason, timestamp, revision and reviewer ID where authenticated. Only status, revision and a fixed report category are public. Never add case information. Retain events for audit until removed under the deployment's retention policy. Optimistic revision checks reject concurrent changes. Rate limiting is 12 writes per minute per edge client key per warm instance. Use gateway controls for global quotas.

## Privacy and recovery

Drafts and previews stay in component memory. No account or browser storage is required. A change of account remounts the private plan. Reviewed text or JSON exports contain the source and personal notes in plain text, so keep them off shared devices. A v1 JSON draft can be reopened under the same resource. No image bytes are exported. The optional preview accepts only PNG up to 2 MB and 3000 pixels per side. It is decoded and redrawn, discarding metadata without obscuring visible information. The original file remains on the device. Disable session replay and never log search terms or form contents. External portals have separate privacy policies.

## Release and rollback

No existing storage migration is needed. Before a future schema change, back up the collection, test old draft fixtures, add a version reader and migrate by stable ID with revision checks. Roll back by reverting the route, dispatcher registration and feature files together. Preserve the restricted audit collection. Do not delete user files.

## Manual checks

1. Open /learn/domestic-worker-support from Learn. Choose Delhi, Wages and search for district. Confirm local labour contacts and the SAMADHAN referral. Maharashtra excludes Delhi. Reset returns national entries.
2. Use Tab and Enter to prepare a plan. Check heading focus, status announcements, no horizontal scrolling at 360, 768 and 1280 pixels, and accessible labels. Test with a screen reader before release.
3. Try a damaged PNG, then a small valid PNG. Verify rejection then local preview. Check the network panel for zero evidence or draft requests. Review and save both formats. Restore JSON under the same record. Edits disable export until reviewed again. Close to clear.
4. Simulate failed, delayed and partial GETs. The bundled records remain readable with unverified warnings. Verify the empty state, reset and refresh. Check that exports keep the date, title, jurisdiction, authority and URL.
5. On staging, report a stale record. Verify a second submission of the same revision returns 409, a citizen cannot approve, and an in-scope admin can revise and approve. Check the event history with an authorized server account. Verify no reviewer notes appear in GET responses.

Run Vitest on src/features/domesticWorker, src/learn/LearnRoutes.test.jsx, src/services/domesticWorkerWelfareService.test.js, src/services/serviceSearchAliases.test.js and src/components/services/OfficialSourceFreshnessBadge.test.jsx. Measure the feature payload separately from shared dependencies. First render uses six embedded records, one bounded review request and no remote images. Automated tests simulate the database and identity provider. A staging deployment is required to validate real credentials and permissions.
