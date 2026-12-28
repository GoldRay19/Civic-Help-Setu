# Public tender timeline and contact restrictions (#5228)

Open **Learn → Procurement blackout periods and tender amendments** at `/learn/procurement-blackout-timeline`. The clarification history viewer also links here. Residents, journalists and prospective bidders can read the index without signing in. Only the issuing authority can confirm the current terms, receive bids or determine an outcome.

## Using the timeline

1. Find a tender by reference, topic, authority, jurisdiction or locality. Searches include everyday terms such as “extra time” and official terms such as “corrigendum”. Both ends of the date filter are inclusive. Terms and record filters must match the same event. Sorting uses the latest indexed date for the whole tender with an ID tie-break.
2. Open the full history. Earlier schedules remain visible. Compare highlighted fields and follow the predecessor links. An amendment to meeting minutes does not replace a schedule. An unavailable attachment means the index lacks that document, even when a public entry survives.
3. Read restrictions in their own tender context. A contact blackout may depend on actual events. No clock counts down from a scheduled opening. Confirm current instructions via the authority directory using the reference if a deep link no longer opens.
4. Mark follow-up tasks and optionally save the private plan in this tab. The reminder is personal and does not send a notification. Restore after a reload, or clear on a shared device. Plans are keyed by tender and version sequence. Opening a different version set starts a fresh plan.
5. Download the complete public timeline and its methodology or flag a discrepancy for site moderation. Neither action contacts a procuring authority.

## Source ownership and versions

The procurement catalogue maintainer owns `src/features/tenderTimeline/records.js`. The index is a curated historical sample, with no live bidding or automatic monitoring. Check sources at least every 90 days and on every reported update. Reopen the actual publisher page and check the reference, local dates, available attachments, source role and contact clause before refreshing the verification date.

- The [central procurement portal](https://eprocure.gov.in/eprocure/app) lists the original schedule, four date corrigenda and a modified minutes entry for 2025_IMD_845044_1. The direct public links are preserved in the record. The [IMD publication](https://internal.imd.gov.in/tenders/20250124_corr_308.pdf) gives the cancellation publication time separately from the page print time.
- The [Assam quotation](https://diragri.assam.gov.in/sites/default/files/swf_utility_folder/departments/diragri_medhassu_in_oid_4/menu/right_menu/right_menu/certified_finger_millet_seed_supply_rfq_dtd._27-06-22_1.pdf) provides scheduled dates on page 1 and contact restrictions in clause 12(a). It does not establish actual opening or award.
- The [MMRDA notice](https://www.mmrda.maharashtra.gov.in/en/tender-notice/contract-award-notice-package-ca-241-metro-line-5) identifies the Metro Line 5 package and issue date. The index makes no claim about award amount or earlier stages.

Add an agency mapping and allowed HTTPS hosts before adding tenders. Each tender has a stable ID, agency key, authority reference, title and events. Append a new event with a unique ID and positive index version. Keep printed identifiers separate. Supply type, title, source URL, checked day, attachment availability, fields and publication date with time when supplied. Use issued only when publication is unavailable. Times are transcribed as printed. Use parent for revisions and related for other follow-ups within the same tender. Never splice a correction into an earlier version. Record verified edits through reviewed commits and retain the original history.

## Moderation, security and recovery

Use the existing Vercel API runtime, server-only FIREBASE_SERVICE_ACCOUNT and CLERK_SECRET_KEY, and the app’s Clerk provider. Static browsing works without these dependencies. Review submissions need the API. An unavailable response leaves the user free to retry the same report.

POST /api/tender-timeline accepts only action, tender, event and reason codes. Public report creates one pending entry per event version and reason. No URLs, free text, login details, files or personal reminders are accepted. The optional local PDF check examines size (up to 5 MiB), extension, MIME and boundary markers only. It cannot establish authenticity or file safety. No file is opened for rendering, retained or uploaded.

GET and the correct and dismiss decisions require a server-verified Clerk admin. The shared verifier uses * for unrestricted jurisdiction. Set explicit jurisdiction metadata matching the agency area or locality for scoped reviewers. Reviewers open the queue below results, compare source documents, and refer for an editorial correction or dismiss. Referral does not alter the official extract. The rate limit is 12 requests per trusted client address per minute per warm instance.

Firestore Admin writes tenderTimelineReports/{id} and audit/{status} below it atomically. Reports have one terminal decision. Repeated operations are idempotent. Competing decisions return 409. The audit retains timestamps, transitions, source and pseudonymous reviewer references. Keep the collection inaccessible to direct browser writes and follow the deployment retention policy. Reviewers should check pending flags before retiring event versions. Retain historical IDs for old reports.

## Deployment and QA

No existing collection is migrated. New documents are created on first use. Keep the session schema at version 1 until a validated migration is supplied. Roll back by reverting the feature changes together and preserving the restricted audit collection. Recheck all source links before redeployment.

Run `npx vitest run src/features/tenderTimeline tests/tender-timeline.test.js src/features/tenderClarificationHistory src/learn/LearnRoutes.test.jsx tests/tender-corrections.test.js` and `npm run build`. Persistence tests use a transaction double and synthetic roles. Verify real identity scopes and Firestore persistence in staging before release.

- Check keyboard-only navigation, labels, live counts, screen-reader announcements, focus return and 200% zoom at narrow and wide widths.
- Search “extra time”, follow the fourth extension to the third, and confirm the separate minutes update and later cancellation remain visible.
- Test a reversed date range, no matches, reset, offline restore, invalid PDF and blocked storage. Inspect the export for dates, source links, methodology and absence of private state.
- Try unauthorized and out-of-scope moderation, repeated submissions and concurrent decisions. Confirm only one terminal audit event exists.
