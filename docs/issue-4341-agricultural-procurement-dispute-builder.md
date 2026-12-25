# Issue #4341: Agricultural procurement dispute builder

## Users, permissions, and non-goals

The workspace is for farmers and other market/procurement participants who need to organize weighment records, quality or grading notes, deduction explanations, payment records, and a dated chronology. It is informational and user-controlled. No sign-in, server persistence, document upload, analytics event containing form values, application submission, authority contact, legal determination, fee or quality calculation, entitlement decision, or payment guarantee is performed.

There is no privileged action in the feature. The source register is changed by a maintainer-reviewed code change, with source history recorded in the data module. User-entered observations are not accepted into or displayed as verified public facts.

## Scope relationship with existing services

- `issue3350ApmcWeighmentAssayingDisputeService.js` already covers market-yard weighment and assaying terminology. This feature does not copy its universal spot-objection, illegality, state directory, or timing claims. It provides a cross-pathway private evidence inventory and chronology instead.
- `issue3352MspProcurementGuideService.js` covers MSP crop/centre, registration, token, and payment-status guidance. This feature does not reimplement eligibility, live centre/token lookup, MSP rates, or payment status. It organizes a user’s transaction records and distinguishes a public-agency case from a market-yard or private-buyer case.
- Existing public procurement/tender modules concern procurement contracts and notices; this page is for the farmer/market participant’s own transaction records.

## Primary journey and workflow model

1. Select a State/UT, transaction channel (regulated market, public procurement agency, private buyer, or unknown), and issue category.
2. Review source-backed route scope. State/local authority mapping remains `unknown` without a verified state or market source.
3. Optionally enter quantities, record labels, amounts, and dates exactly as shown in the user’s own papers. The page does not calculate whether a deduction or payment is correct.
4. Check which kinds of records the user has; no record number or file is requested.
5. Add dated user-entered chronology items. The workflow labels contact and response states as user-marked and unverified.
6. Prepare, edit, print, or download a source-linked summary. The user reviews and shares it outside the app if they choose.

The typed JSDoc data shape and version marker are in `src/data/agriculturalProcurementDisputeData.js`. `draft`, `prepared`, `user-marked-contacted`, `response-recorded`, and `closed-by-user` are worksheet states only. They do not mean that an authority received a submission or issued a response.

## Source register and route matching

Source records contain stable IDs, schema/version, authority, jurisdiction, authority scope, source type, source URL, publication/effective dates (null when the page/notice does not state them), last-verified date, scope labels, and change history. Search and source matching are deterministic and do not infer legal authority.

- e-NAM trader information is limited to e-NAM platform context. Its no-registration-fee statement is not a state trader-licence fee or a local charge rule.
- e-NAM FAQ material describes a platform connected to physical markets and says state-law customization is relevant; it is not a universal local procedure.
- CPGRAMS is linked only as a government-service public grievance channel. Users must inspect current exclusions and select the appropriate agency. It is not presented as a private-buyer route.
- The FCI notice is an explicitly narrow historical reference for rice millers delivering custom-milled rice (CMR) to FCI. It is not a farmer/MSP channel and does not establish that its route remains active; users must confirm current availability with FCI.
- No state/market fee, deduction rule, quality specification, payment deadline, local contact, or local grievance route is bundled. These stay unknown until a dated primary source is reviewed.

`assessProcurementSourceFreshness` marks missing, future-dated, and over-180-day source checks as needing review. That is a review reminder, not proof that a notice is active or inactive. `mergeProcurementSources` keeps the newest valid version for a stable source ID. Every revision appends a dated `changeHistory` entry.

## Maintainer correction and approval workflow

1. Confirm the canonical primary document/page, issuing authority, and intended jurisdiction.
2. Record publication and effective dates only when the source states them. Otherwise keep those fields null.
3. Describe the exact scope and any exclusions in plain language; do not generalize platform guidance or a single agency notice.
4. Increment the source `version`, append a dated history item with the changed field and reviewer rationale, and update `lastVerifiedAt`.
5. Open a pull request containing the source link, relevant public record context, and a summary of the changed wording. A maintainer review/approval is required before the code record becomes visible.
6. Run service and page tests, source validation, locale JSON checks, and manual QA. If sources conflict, keep both links and the conflict unresolved until editorial review; do not auto-select one.

## Privacy and retention

No details are written to local storage, server APIs, query strings, share links, or analytics. Form state stays in React memory for the page session and can be cleared with **Clear in-page worksheet** or by leaving/reloading the page. No document upload exists, so uploaded-file type/content validation and metadata stripping are not applicable.

The form blocks common sensitive number/contact patterns and credential words, but pattern detection is incomplete. The download masks common patterns; this is not a privacy guarantee. The user is warned to review the entire generated file before sharing. The worksheet never asks for Aadhaar/PAN, bank credentials, account numbers, OTPs, phone/email, private address, trader identity, or a government reference number.

## Empty, offline, partial, and error states

- Unknown state/local authority route: show an explicit unknown state and direct the user to a current notice, not an assumed office.
- Private buyer: do not suggest a public route or interpret contract rights.
- Unidentified transaction channel: require confirmation before suggesting a route.
- FCI CMR notice: show only when the user selects the narrow rice-miller context and retain the historical/status caveat.
- Empty source search: announce the empty result and offer one-step filter reset.
- Invalid date, unsupported selection, negative amount, excessive notes, malformed event, or sensitive-looking text: prevent summary generation and show a recoverable validation message.
- Offline: the source register and page work from bundled data; external official destinations require connectivity. No live procurement status is shown.
- Conflicting/updated primary records: mark for editorial review and preserve versions; do not infer which rule controls.

## Integration and rollback

Routes are `/agricultural-procurement-dispute`, `/procurement-weighment-dispute`, and `/farmer-payment-deduction-dispute`. The canonical route is in Navbar and Services and has route metadata/diagnostic coverage. The page reuses the standard header, existing language context, and the repository’s common PII pattern helper.

No backend, migration, or persistent schema write is added. Rollback is reverting the route, navigation/metadata entries, page, data/service modules, tests, locale keys, and this document; no user data migration is needed.

## Manual QA checklist

1. Open each route alias and confirm it renders the same page with one main landmark and a single page heading.
2. At desktop, tablet, and narrow mobile widths, inspect source cards, form fields, timeline, and summary for horizontal overflow.
3. Use keyboard only to search/filter sources, change fields, check evidence, add/remove an event, build a summary, change user-marked workflow state, clear the worksheet, and use print/download.
4. Select Karnataka and regulated market; confirm the local route remains unknown and the e-NAM links remain platform-scoped.
5. Select public procurement. Confirm CPGRAMS is scoped to government service and the FCI notice is not a farmer route. Select the CMR rice-miller checkbox and confirm the warning remains visible.
6. Select private buyer; confirm no government channel is suggested.
7. Test missing state, malformed dates, negative numeric fields, long text, PII-like text, and invalid timeline type in service tests. Confirm the page blocks summary generation.
8. Add events out of order and confirm the summary sorts them by date and labels them user-entered.
9. Generate, edit, clear, print, and download the text summary. Confirm source citations and user-control disclaimers remain present and no inputs are saved after reload.
10. Disconnect network after loading; verify the bundled guide remains usable and external portal links are clearly separate.
11. Change fixture source verification dates to current, stale, missing, and future and check the corresponding review label.

## Quality targets

- Every source-backed factual statement has an authority, original URL, jurisdiction, and last-verified date.
- No local legal/payment/fee claim is shown without a current, dated, jurisdiction-matched primary source.
- Invalid draft inputs cannot produce an export.
- Notes and record values never enter persistent storage or network requests.
- The source merge is idempotent, version-aware, and deterministic.
- Forms use labels and fieldsets, status/errors are announced, focus is visible, and layout responds at mobile widths.
