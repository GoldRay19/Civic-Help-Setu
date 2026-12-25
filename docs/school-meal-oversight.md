# School meal oversight · #4309

## Repository inspection before implementation

At b65f86818, /nsoc26-guides/4824 provides general meal feedback guidance. /learn/workspaces/school-meal-service-record separates the school, department and community accounts, checks serving days and menus and calculates missed days. The #3279 nutrition audit service and #3338 allergy guide address separate questions. No existing flow connects those comparisons to a structured, non-identifying hygiene record with state contacts, moderated references and private draft recovery.

Parents, carers and school management committee members open Learn or the meal record workspace, compare a serving day with the dated menu and school account, note hygiene observations, request review and keep a dated follow-up. Use the existing dayOutcome rule. Directory reviewers see only source disputes. No child details, named schools, medical information, public reports, inspections, government submissions or eligibility decisions.
## Reporting journey and authority boundaries

Open /learn/school-meal-oversight. Use one report per day and compare one menu item at a time. Check the school calendar, current notice and any substitution before requesting clarification. Unknown means there was no reliable observation. Differing accounts stay unresolved. An observation about soap, food covering or utensils is not an inspection finding. Use the structured request selector to edit the wording and correct individual fields before review. No free-text allegations or child identifiers belong in the report.

- The [Ministry of Education PM POSHAN guidelines dated 21 December 2022](https://pmposhan.education.gov.in/Files/Guidelines/2023/Guidelines%20on%20PM%20POSHAN%20SCHEME.pdf#page=116) describe monitoring. See also the [school management committee guidance](https://pmposhan.education.gov.in/Files/OrderCirculars/2015/Presence_of_parentsTesting_MDM.pdf). Ask the head teacher or committee to clarify local records, then confirm the block or district education or meal contact if unresolved.
- Himachal Pradesh lists a [school meal grievance form](https://mdmhp.nic.in/Grievance/Register) and [SMS updates](https://mdmhp.nic.in/Grievanc/Index/TR). Official indexed content was available but live access could not be confirmed. Keep any verification details on the official site.
- Uttar Pradesh offers [Jansunwai Samadhan](https://jansunwai.up.nic.in/) for general departmental grievances, status, reminders and feedback. Confirm department and district before proceeding. No school-specific intake is assumed.
- State publication dates, district directories, local menus, fees and deadlines are unverified. General explanations and translations are unofficial. No nationwide menu or automatic escalation is inferred.

## Content ownership and moderation

Education content maintainers own the version 1 catalogue. Recheck school guidance every 90 days and contact pages every 30 days. Verify exact destinations, jurisdiction, issuer, publication date where available and current scope. Update checked in UTC and keep reasons and reviewers in Git. Remove live-access caveats only after direct verification. Extend area keys, filter options and same-area report and follow-up links together. Identical repeated imports collapse. Conflicting IDs stop validation. Review both state copies of shared guidance when it changes.

GET /api/school-meal-oversight returns directory status only. Curated entries begin at revision zero when the store is available. Public corrections send a fixed issue category, source ID, report action and revision. They flag a disputed source for review without publishing case details. Refresh after revision conflicts. The write limit is 12 per client per minute per running instance. Use edge controls for distributed abuse.

Admins check originals and reject unsupported challenges with reasons, request revision or approve after deploying a reviewed catalogue change. Retirement is terminal. Approval cannot refresh the source date. The handler checks the existing Clerk admin role and matching or global jurisdiction. The shared verifier treats missing admin jurisdiction as global. Set explicit scopes for restricted admins. Firestore Admin transactions update schoolMealOversightReviews/{id} and append events/{revision} with actor, timestamp, reason and source snapshot. Restrict direct database access. Never include resident information in decision reasons.

## Privacy and rollback

One in-memory draft per state lasts until cleared, account change or navigation away. Separate downloaded files are needed for separate days. JSON recovery accepts version 1 files up to 16 KiB, validates state, dates, enumerations and inventory, rejects unexpected fields and regenerates citations. Approval resets. Anyone with file access can read a download. Keep it private and delete it when finished. Dates and context can identify a group even without names.

The local PNG preview uses the existing decoder, MIME, extension, header, size and dimension checks up to 2 MB and 3000 pixels per side. Redrawing discards original metadata. Visible details remain. Never select images showing children, faces, uniforms or school identifiers. No image enters the export or review API. No existing schema migration. Revert the feature commit to roll back and retain private audit history.

## Manual verification

1. Follow the link from the serving-day record. Check keyboard focus, state and topic filtering, search, empty results and reset. Try an unsupported state. Expect no invented destination.
2. Compare conflicting service accounts. Expect a clarification prompt. Check a holiday and an out-of-date menu. Neither should produce a finding. Record a hygiene observation and reported closure, then review neutral wording.
3. Reject a damaged image and preview a small redacted PNG. Inspect network requests for absence of meal details. Review, save, clear and restore. Expect the original choices, refreshed citations and no export approval. Check print preview before and after review.
4. Simulate missing, partial and failed review responses after load. Check warnings and continued local editing. Test real Clerk roles, competing revisions, private database access, throttling and screen readers in staging. Never submit test grievances.
5. Run Vitest on schoolMealOversight, LearnRoutes, RecordWorkspacePage, school-meal-service-record, the nutrition audit and special diet services, midday-meal-menu-quality-feedback, serviceSearchAliases and OfficialSourceFreshnessBadge. At b65f86818, 78 tests passed in 11 suites. The production lazy JS chunk measured 8.51 kB gzip excluding shared dependencies.
6. Chrome with simulated review data showed no portal overflow at 360, 768 or 1280 pixels and no scoped axe violations after recovery.
