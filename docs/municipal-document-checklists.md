# Municipal document checklists (issue 2853)

Open **Learn → Municipal document checklists by application type** or the municipal link on **Print Preparation Controls**. The route is `/learn/municipal-document-checklists`. The existing service print view remains usable.

## Setup

Use the repository Node version, run `npm ci` and use `npm run dev` for the interface. Run the app with its Vercel API runtime for review operations. Vite alone does not supply the API. Set the existing server-only `FIREBASE_SERVICE_ACCOUNT` JSON and `CLERK_SECRET_KEY` in the API environment. Configure the existing Clerk provider in the frontend. Never place a service account or secret in a client environment variable.

Firestore Admin creates records on first write. Existing Firestore rules deny direct client access by default. No extra indexes or migration are required. An admin needs Clerk public metadata role `admin` and jurisdiction matching the city or state. The shared actor verifier treats absent jurisdiction as `*` (all areas). Set it explicitly for local reviewers. Demo sign-ins cannot authorize changes.

## Resident workflow and privacy

1. Search by service, document or authority. Combine application type and municipality, sort and page through results.
2. Open the exact service and review the linked source, authority, version, formats and expiry instructions. The catalogue includes selected requirements. Confirm case-specific additions directly with the office.
3. Mark documents ready or print. Check marks and search stay in page memory across list navigation and network interruptions. Reloading or leaving clears them. Keep printouts private.
4. Choose a correction reason to make a draft. Only **Submit correction** sends it to Civic Help Setu. A report concerns the public listing. It does not file a municipal application or establish a requirement. Requests contain no check marks, document contents, account numbers or free text.

Static references remain readable after loading if the connection fails. Without review metadata, entries say unverified. If review data was previously loaded the offline banner applies to that snapshot. Reconnect or retry for current status. The site does not download external documents in the background. Withholding is an editorial control on public references, never a mechanism for storing confidential data.

## Maintaining sources

The municipal catalogue maintainer owns `src/features/municipalChecklists/catalog.js`. Each record has a stable ID, increasing version, application type, jurisdiction, authority, ordered document IDs, accepted format, expiry note and source. Publication, effective and expiry dates are ISO calendar days or null when unknown. Last check uses India time. The shared freshness window is 30 days inclusive. A validity end day is inclusive too.

- [NDMC licence form](https://online.ndmc.gov.in/hl/htl/applicants/register.aspx) covers selected health trade fields. Recheck the individual upload controls and the document table, including the stricter size wording.
- [GHMC online trade procedure](https://ghmc.gov.in/Townplanning_Reports/Online_Procedure_Trade.pdf#page=1) covers provisional uploads. File extensions are unspecified.
- [GHMC Citizen’s Charter](https://www.ghmc.gov.in/CitizenCharter/CitizenCharter-19.06.pdf#page=4) covers services 5–7. Verify current attestation and form instructions with GHMC.

Before adding a service, open the authority page, compare each field and record the date. Extend the authority, area and exact HTTPS host mapping in `model.js` if needed. Keep unreported dates unknown. Reject duplicate IDs and keep stable item IDs when wording changes. Update version, tests and catalogue together in a reviewed commit. Never put private documents or personal data in the catalogue.

Admins can filter to **Show only listings needing review**. Choose a reason and withhold a disputed listing, or check the source, attest to the review and publish. Publishing clears pending reasons and refreshes verification. If a source changes, withhold first and correct the versioned catalogue through code review. An existing database review whose source digest no longer matches is withheld until reconfirmed. New, previously untracked catalogue entries use the checked-in source dates. Git records content revisions. Live source changes are identified by manual checks and resident flags, without automated scraping.

## API and storage

`GET /api/municipal-checklists` returns public review metadata under `reviews`. The catalogue is bundled once. The UI matches by ID and version and ignores duplicate or malformed review rows. This small catalogue uses local filtering and four results per page. Before scaling to hundreds of records, paginate Firestore reads.

`POST /api/municipal-checklists` accepts only `id`, `version`, `revision`, `action` and `reason`. A successful write returns the current `review`. Public submit accepts broken, changed, conflict or format. Admin withhold accepts the same reasons. Admin publish requires verified. Admin actions require a bearer token. Configure authorized roles only on the server. Rate limiting defaults to 12 writes per trusted edge address per minute per warm instance.

A transaction updates `municipalChecklistReviews/{id}` and appends `events/{revision}` below it. It stores a source digest, publication state, revision and pending reason codes. The event includes a timestamp, transition, reason, previous review information and a pseudonymous admin reference or public marker. Restrict audit access to authorized maintainers. No raw actor, IP or token is stored in the audit. Review history persists until removed under the deployment’s retention policy.

A duplicate request for a revision returns the current state without writing twice. Conflicting edits return 409. Refresh before making a new decision. Invalid input returns 400, denied authentication or scope 401/403, rate limiting 429 and unavailable storage 503. Rollback by reverting the app release and retaining the collection and audit. Recheck mismatched catalogue versions before republishing.

## Validation and manual checks

Run `npx vitest run tests/municipal-checklists.test.js src/features/municipalChecklists src/learn/LearnRoutes.test.jsx src/pages/DocumentChecklistPrintView.test.jsx src/services/documentChecklistPrintService.test.js`. Run `npm run build` then `node tests/municipal-checklists-browser.mjs` with Chrome installed (set `CHROME_PATH` outside macOS). Tests use isolated, synthetic Firestore transactions. Verify real Clerk scopes and persistence on a staging project before production rollout.

- At 320, 768 and 1280 pixels and 200% zoom, confirm long names wrap and all controls remain reachable. Tab, Enter and Space should operate filters, checkboxes, pagination and submission.
- With VoiceOver or NVDA, check heading navigation, selected service, live result count, progress, validation alerts and success messages. Print preview should include sources and hide correction controls.
- Try a nonsense search, reset, interrupt connectivity while preparing a correction and reconnect. Check marks and draft should survive. A failed write must never show success.
- In staging try an out-of-area admin, then an authorized reviewer. Inspect the audit, repeat a request, change the source version and test a concurrent edit. Expect denial, one event per change, withheld changed data and a conflict on a competing decision.
