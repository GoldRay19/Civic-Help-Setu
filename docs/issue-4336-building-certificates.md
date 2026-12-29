# Building completion and occupancy certificate verification · #4336

## Resident journey

Open **Learn → Building completion and occupancy certificate verification** at `/learn/building-certificate-verification`, or use the link from `/building-plan-approval`. Residents, tenants, buyers and representatives can use the navigator without signing in. The existing plan approval guide covers application preparation. This page reuses the approval service's stage keys to compare records after issue.

1. Choose the issuer's jurisdiction. The initial directory shows all available sources. An uncertain jurisdiction leaves the private case with national references and no inferred local route. Changing city after editing requires confirmation and clears the earlier worksheet.
2. Search a phrase across English or Hindi descriptions, authority, state and original title. Filters intersect. The date sort uses the latest valid review date, with title and stable ID as tie breakers.
3. Select a document in the worksheet. Open the external authority link and compare its title, issuing office, revision, covered portion and stated use with the document you have. Repeat for additional document types. Each type retains independent answers. An unavailable lookup, partial coverage or conflicting information calls for confirmation.
4. Mark evidence categories. Add dated checks, enquiries, acknowledgements and replies privately. Edit or remove entries and choose a follow-up. The system never certifies a building, determines ownership or safety, or files an application or appeal. Government decisions and corrections remain with the competent authority.
5. Review the dated text preview, then enable printing or download. Changes to the content require a fresh review. Keep exported copies private, including print queues and shared-device downloads.

## Sources and scope

Municipal data maintainers own `src/features/buildingCertificates/catalog.js`. Preserve official titles and distinguish the following sources. The initial checks took place on 28 December 2026.

| Coverage | Verification route |
| --- | --- |
| National definitions | [Gazette text of the 2016 Act, section 2](https://rerait.telangana.gov.in/PDF/Real_Estate_Act_2016-26-03-2016.pdf#page=3), clauses (q), (zf) and (zq) on pages 3, 5 and 6. [MoHUA FAQ](https://rera.mohua.gov.in/new-img-rera/FAQs-on-RERA.pdf#page=7) explains terminology and combined certificates. Confirm applicable local law. |
| Kolkata, West Bengal | KMC Building Department [sanction search](https://www.kmcgov.in/KMCPortal/jsp/BuildingPlanCaseSearch.jsp) and [completion search](https://www.kmcgov.in/KMCPortal/jsp/BuildingCompletionCertificateSearch.jsp). Refer service concerns to [KMC complaint registration](https://www.kmcgov.in/KMCPortal/ComplaintFormAction.do). A separate occupancy lookup is unverified here. |
| Mira Bhayandar, Maharashtra | MBMC [building permission lists](https://mbmc.gov.in/en/mbmc/building-permissiondetails) and [urban planning index](https://mbmc.gov.in/en/mbmc/list-of-commencement-and-occupancy-certificates). The latter links to 2023–24 commencement and full or partial occupancy records. Confirm newer records and completion terminology with the issuer. Use [municipal complaint channels](https://mbmc.gov.in/en/complaint-registration) for follow-up. |

Only the route and its public description are catalogued. The application does not query a live building registry. Directory gaps cannot establish that a document is absent. Publication dates remain unknown where the page gives no verified date. An index year is separate from publication. Summaries and translations are unofficial.

## Data and moderation

* Add the issuer key, city, state, name, source class and exact HTTPS host. Add one entry per stable ID with version, applicable stage keys, title, public URL, publication date or null, checked date and both explanations. Dates are ISO calendar days in India. Validate with `ingest`. Repeated identical rows collapse. Different rows sharing an ID are suppressed with a partial-data warning. Resolve in Git before publishing.
* Check source ownership, wording, dates, redirections and lookup scope at release, on a report and at least every 90 days. A warning appears on day 91. Reload for a new reference day. There is no background polling. Change content through a reviewed Git commit, keep the ID, increment the version and retain history. Changed content with an existing review digest is withheld pending fresh approval. New curated links are labelled as awaiting sign-off.
* Site reviewers open the report control on the source card. Public reasons are broken, changed, conflict and appeal. A site appeal requests reconsideration of the directory entry only. Reports are unverified. A Clerk administrator in scope can withhold with a reason, inspect the original and approve after checking the current version. Approval refreshes the review date. General residents cannot publish.
* GET `/api/building-certificates` returns review metadata only. POST accepts exactly `id, version, revision, action, reason`. Actions are submit, withhold and publish. Publish requires the verified reason. The shared municipal handler checks Clerk role and global, state or city scope on the server. Rate limits are 60 reads and 12 writes per client per minute per warm instance. Monitor aggregate traffic at the edge. Refresh on a revision conflict.
* Firestore stores `buildingCertificateReviews/{id}` and append-only application audit entries at `events/{revision}`. A transaction records timestamp, pseudonymous actor, source digest, action, prior state and new state. Matching retries return current state. The server selects the collection and policy. Direct client Firestore access must remain denied. Existing municipal checklist data uses the original defaults.
* No addresses, identity documents, plan drawings, private event details or evidence bytes go to the review API. A local import accepts only a UTF-8 .txt file up to 1024 bytes with one displayed category code per line. For example, use `planCopy` and `replyCopy` on separate lines. Only categories survive in page memory. Original names and metadata are discarded by the reader, but the original file remains on the device. Clear, reload, leave or change accounts to discard the case. Browser downloads and external portals have separate retention.

## Setup and rollback

Use the repository Node version, `npm ci` and `npm run dev`. For live reviews deploy the existing API with server-only FIREBASE_SERVICE_ACCOUNT, CLERK_SECRET_KEY and the project's Clerk frontend configuration. Without the API the private tools remain available and review status is labelled unavailable. The first review write creates the separate collection. No resident data migration or new index is required.

Back up records and event subcollections before schema changes. Revert the Learn route, guide link, handler and shared review policy changes together. Keep existing audit data under restricted access. Restore incorrect source text as a higher version for new review. Do not recycle IDs.

## Release checks

Run `npx vitest run src/features/buildingCertificates tests/building-certificates.test.js src/features/municipalChecklists tests/municipal-checklists.test.js src/learn/LearnRoutes.test.jsx src/services/buildingPlanApprovalWorkspaceService.test.js`. Then run `npm run build` and `node tests/building-certificates-browser.mjs`. Set CHROME_PATH when necessary. The browser test intercepts the API using the real handler with a synthetic transaction store.

- Verify every displayed link, issuing body, jurisdiction and checked date against the original. Confirm unknown dates remain explicit. Check stale and conflicting fixtures.
- At 320, 768 and 1280 CSS pixels and 200% zoom, expect no horizontal page scrolling. In both languages, test keyboard focus, announced result counts, duplicate warnings, editing and clearing with a screen reader.
- Search for a missing term and reset. Compare Kolkata completion with Mira Bhayandar partial occupancy. Cancel a district change to retain data and confirm one to erase it. Use a second account to check isolation.
- Expect zero case payloads in network traffic, logs, storage, URLs or analytics. Reject renamed, oversized or invalid lists. Confirm print hides the summary before review. Inspect dated citations after download.
- On a slow connection expect one initial review request per production mount, an eight-second request timeout and no automatic authority PDFs. Disconnect after load and continue privately. Reconnect and refresh.
- On staging verify 401/403 for unauthorised actions, 409 for conflicting edits and 429 on excessive traffic. Confirm one audit entry per successful revision after retries and persistence across cold starts. Verify live Clerk and Firestore separately from the automated doubles.
