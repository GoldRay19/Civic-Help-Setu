# Hospital referral policies and transfer preparation (#5602)

## Use the guide

Open **Hospital referrals, waiting lists and transfers** at `/learn/hospital-referral-policies`. The Learn registry discovers the route automatically. The existing general transfer checklist and district network remain separate. This directory uses selected hospital publications and programme standards. No sample facilities are included.

Choose a jurisdiction, hospital and topic or search public wording. Filters intersect at publication level. Reset reveals all publications. Read the applicable sections, inspect their authority and date, then choose **Prepare for** to bring up five questions. Check arrangements with the referring and receiving teams. The hospital decides admission, priority and actual transfer arrangements. This guide offers no triage, individual wait prediction, appointment, complaint filing or endorsement.

Search and check marks stay in page memory. Switch hospitals, clear the checklist, change accounts or leave to reset preparation. Printed copies remain with the user. There are no patient fields or uploads. A source flag is a separate action that sends only an enumerated issue and catalogue references to site editors. Hospital service complaints go to the grievance channel in the relevant publication.

## Authorities and boundaries

- Delhi coverage is limited to AIIMS New Delhi. See [outpatient referrals](https://www.aiims.edu/index.php/en/citizen-charter?id=229), [indoor services and waiting lists](https://www.aiims.edu/index.php/en/citizen-charter?id=232) and [grievances](https://www.aiims.edu/index.php/en/citizen-charter?id=233).
- Assam coverage is limited to the [Kokrajhar Medical College & Hospital charter](https://kokrajharmch.assam.gov.in/document-details/citizen-charter-0). Its update date does not establish an effective date.
- The [NHA and QCI Bronze standard, PC 6, PDF page 39](https://pmjay.qcin.org/assets/img/nha-img/docs/Bronze%20Quality%20Certificate%20Standards.pdf#page=39) is programme guidance for the stated scope. Neither hospital is assumed to hold this certification. The original NHA link served HTML during verification and is retained as unavailable. The second source version records a replacement link to the same edition.

Missing information requires confirmation. The guide contains no live queue, bed or ambulance data. The page can continue after loss of connectivity once loaded. Cold offline loading and access to external publications require separate network support.

## Catalogue and changes

Civic content editors maintain `src/features/hospitalReferralPolicies/sources.js` in reviewed pull requests. The UI and API share the validated model.

| Entity | Contract |
| --- | --- |
| Authority | Stable code, display name, exact HTTPS host, state or India |
| Hospital | Stable code, authority key, matching state and name |
| Charter | Persistent document ID, hospital and authority keys, version metadata, title, URL and topic-to-extract map |
| Programme standard | Authority, document metadata, one topic and extract, no facility association |
| Snapshot | Consecutive integer version, previous version or null at version 1, checked day, publication, effective and expiry days, availability and sections |
| Review | Source ID and version, revision, listed or withheld, check date and pending reason codes |

1. Check the official publication, scope, exact wording and contact route. Record only public institutional information. Preserve undated fields as null. Keep month-only edition notes in the title. Use YYYY-MM-DD and Indian calendar days. Keep each verification tied to the edition checked.
2. Add the issuer and facility if needed. Import a charter with sections or a programme notice with topic and extract. The adapters use the same immutable snapshot shape. Never edit earlier snapshots or shared constants to introduce a correction. Append a version with its previous number. Keep old values intact, including earlier dates and URLs. Git records the reviewed source changes.
3. Ingestion collapses identical revisions, quarantines conflicting duplicates, gaps, invalid dates, jurisdiction changes and missing relationships. Use a new series ID for a new issuer. Catalogue errors appear separately and require a code correction. The app never resolves a conflict by choosing the last input.
4. Run the checks below. Deploy catalogue and API together. New entries start with the maintainer-reviewed catalogue date. A changed digest on an existing review is withheld until rechecked. Earlier links are historical. The printed questions retain source references.

## Source checks and moderation

Run `node scripts/check-hospital-referral-policies.mjs` weekly and after link changes. It checks current sources sequentially with an eight-second HEAD timeout and no automatic redirects. Exit 1 means inspect the queue. Some sites disable HEAD or return a generic page. Confirm the content manually before changing availability. A successful response cannot verify wording. The command checks the bundled verification date. Compare it with server reviews. It never publishes changes.

Review at least every 90 days and immediately on a change report. The editorial queue includes missing reviews, stale verification, conflicting dates, expired or future records, unavailable sources, withheld policies and community flags. Pending reports are unverified. Confirm the text with the issuer before verification. Withhold unresolved material and process reconsideration requests. Unavailable, expired and future publications require source correction or a valid period before publication. A review-service outage displays bundled summaries as archived where possible. Known withheld decisions remain hidden while reconnecting.

Use the app's existing server configuration for Firestore Admin (`FIREBASE_SERVICE_ACCOUNT`) and Clerk (`CLERK_SECRET_KEY`). Keep secrets server-side and disallow direct browser reads and writes to the review collection. Vite without an API will show a review warning.

- GET `/api/hospital-referral-policies` returns public review states. POST accepts exactly id, version, revision, action and reason. Public submit reasons are broken, conflict, changed or appeal. Publishing with verified or withholding with a reason requires a server-verified admin in the issuer's jurisdiction or global scope.
- The existing checklist store creates `hospitalReferralPolicyReviews/{id}` and immutable `events/{revision}` transactionally. Events contain a pseudonymous reviewer or public label, reasons, time, digest and previous state. Restrict audit access. Exact retries and repeated pending reasons are deduplicated. Refresh on 409 or timeout. Observe Retry-After on 429. Per-instance limits are 60 reads and 12 writes per client per minute.
- No existing database migration is required. Back up documents and events before schema changes. Roll back the route, API and catalogue together. Retain the review history, and recheck mismatched digests.

## Verification

```sh
node_modules/.bin/vitest run src/features/hospitalReferralPolicies tests/hospital-referral-policies.test.js src/features/government-hospital-patient-referral-transfer src/features/districtHealthReferralNetwork src/learn/LearnRoutes.test.jsx tests/municipal-checklists.test.js
npm run build
node tests/hospital-referral-policies-browser.mjs
```

The browser test uses a localhost preview on port 45602, a synthetic Firestore store and Chrome. Set CHROME_PATH outside the default macOS installation. Test doubles do not exercise production Clerk or Firestore credentials.

Manually test keyboard focus, screen-reader result announcements, narrow screens and 200% zoom. Select Assam, search waiting lists and check that AIIMS is excluded. Prepare a visit and print. Only questions and references should appear. Switch to national standards, inspect both versions and confirm the older link warning. Disconnect after loading and check that the checklist remains usable. In staging, report a conflict and confirm it reaches the queue. Verify a different state’s admin is refused, then check withholding, reconsideration and restoration with an authorised editor. Inspect the network for absence of searches and checklist values.
