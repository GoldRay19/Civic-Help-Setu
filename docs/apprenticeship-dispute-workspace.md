# State Public Apprenticeship Contract and Stipend Dispute Preparation Workspace (#5462)

## Scope and boundaries

This workspace is mounted automatically via the Learn route registry at `/learn/apprenticeship-dispute-workspace` (`src/learn/routes/apprenticeship-dispute-workspace.js`). Using the Learn route plugin avoids touching shared routing files (`src/App.jsx`, `src/components/Navbar.jsx`, or `src/locales/en.json`).

Existing apprenticeship guides and tools remain untouched:
- `src/pages/ApprenticeshipProfileCorrectionWorkspace.jsx` covers candidate profile corrections and duplicate registration.
- `src/data/nsoc26-guides/apprenticeship-stipend-delay-grievance.js` and `src/data/nsoc26-guides/apprenticeship-contract-modification-early-exit.js` remain lightweight static guides.

This workspace organizes:
- **Public records**, **responsible authorities**, **process stages**, **document categories**, **notices**, and **follow-up milestones**
- **Jurisdiction-specific rule configuration** and **versioned guidance** (v1.0)
- **Three separated layers**: read-only official disclosures, unverified resident observations (including milestone status history), and local-only private notes
- **Correction/reporting workflow** backed by `/api/apprenticeship-dispute-review`
- **Accessible search, filters, responsive layout, and printable/exportable checklists**

Civic Help Setu never adjudicates disputes, files grievances, calculates legal entitlement, or guarantees deadlines, fees, or outcomes. Users are explicitly directed to the competent Apprenticeship Adviser, RDSDE, Board (BOAT / BOPT), or statutory grievance portal for submissions and decisions.

## Official sources and freshness policy

All bundled entries in `src/features/apprenticeshipDispute/catalog.js` use verified HTTPS `.gov.in` / `.nic.in` portals:
- National baseline (`IN`): `https://www.apprenticeshipindia.gov.in/`, `https://nats.education.gov.in/`, `https://www.msde.gov.in/`, `https://dgt.gov.in/`, `https://pgportal.gov.in/`
- Maharashtra (`MH`): `https://rdsdemaharashtra.dgt.gov.in/`, `https://grievanceredressal.dvet.gov.in/`, `https://mahaswayam.gov.in/`
- Tamil Nadu (`TN`): `https://www.rdsdetamilnadu.dgt.gov.in/`, `https://nats.education.gov.in/`
- Karnataka (`KA`): `https://rdsdekarnataka.dgt.gov.in/`, `https://dgt.gov.in/`
- Uttar Pradesh (`UP`): `https://rdsdeuttarpradesh.dgt.gov.in/`, `https://sewayojan.up.nic.in/`

Publication and effective dates are set to `null` (`Date unavailable`) when not directly verified from a primary gazette document—dates, fees, deadlines, and contact numbers are never fabricated.

Freshness windows:
- **30 days** for portal, notice, authority, and grievance links
- **60 days** for statutory framework and document category guidance

Overlaps and conflicts (such as the NAPS vs NATS portal split, differing public summaries of stipend calculation bases, Maharashtra DVET vs central routing, and UP listing vs registered-contract scope) are explicitly flagged via `conflictGroup` and `conflictNote`.

Selecting **"Other state / UT (source unavailable)"** shows an explicit unavailable-source state and warns users not to substitute another state's guidance.

## Privacy and safety controls

- Private notes and status history summaries stay in browser memory only and are never sent to any API or moderator.
- `validatePrivateText` blocks passwords, OTPs, PINs, CVVs, Aadhaar, PAN, IFSC codes, UPI handles, emails, long digit runs (account/phone/ID numbers), and high-entropy secrets detected by `inspectStringForPII` without echoing the offending value.
- Export (TXT, JSON) and print (`window.print()`) require checking an explicit review confirmation box, which automatically resets after any edit.
- JSON imports are capped at 16 KiB, validated against schema v1 and the active jurisdiction, and stripped of any imported `officialReferences`, `references`, `approved`, or `reviewed` fields.

## Correction / reporting API

`api/_lib/handlers/apprenticeship-dispute-review.js` is registered in `api/[...path].js` at `/api/apprenticeship-dispute-review`:
- `GET` returns directory review status only (`503` when Firestore Admin is unavailable).
- `POST` with `action: "report"` accepts only fixed `correctionReasons`, source `id`, and `revision`. Per-instance rate limit: 12 requests/minute per client key. No personal details are accepted.
- `POST` with `approve | reject | revise | retire` requires a Clerk-verified `admin` actor with matching jurisdiction (`*` or the record's jurisdiction) and an audit reason (max 240 chars).
- Transactions update `apprenticeshipDisputeReviews/{id}` and append immutable snapshots to `events/{revision}`.
- `firebase/firestore.rules` already denies all unmatched collections by default, keeping direct client database access closed.

## Rollback

Revert the feature commit (or PR) to remove the Learn route, workspace module, API handler, and `api/[...path].js` registration. Retain restricted `apprenticeshipDisputeReviews` audit records if deployed.

## Manual verification checklist

1. Open `/learn/apprenticeship-dispute-workspace` and tab through every filter, disclosure link, correction control, checklist input, and status history button to confirm visible focus and label associations.
2. Verify loading, empty (unmatched search), error/unavailable review API, and "Other state / UT (source unavailable)" states.
3. Confirm Official Disclosures, Resident Observations, and Private Notes are visibly and semantically separated.
4. Enter an OTP/password/Aadhaar/IFSC/email/long digit string in Private Notes and confirm the alert blocks export and disables the review gate without echoing the value.
5. Add and remove status history events, edit a field after checking the review box, and confirm export/print locks again.
6. Export and re-import a JSON checklist, confirming injected external references and approval flags are stripped and wrong-jurisdiction imports fail.
7. Confirm responsive layout at 360px, 768px, and 1280px widths and check print preview shows reviewed checklist and official citations while hiding interactive controls.
