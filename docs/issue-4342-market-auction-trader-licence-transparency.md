# Issue #4342: Market auction and trader licence transparency

## Audience and purpose

This page is for farmers, traders, market participants, and residents who want to inspect public market information or prepare a neutral clarification request. It brings source-linked information about arrivals/prices, auction process, market fees, and trader licensing into the Civic Help Setu service directory.

The current record set contains central portal references and narrowly scoped e-NAM statements. State and market-yard fee schedules, auction notices, trader registers, and live arrival snapshots are not bundled until a dated primary record is reviewed. An empty state means this hub has no verified record; it does not mean a rule, market, or notice does not exist.

## User journey, permissions, and non-goals

1. Open AGMARKNET for current market/date/commodity arrivals or price publications, or open e-NAM information for platform registration context.
2. Search and filter the source register by topic, publication status, and jurisdiction.
3. Select a state/UT and a topic, optionally record an observation date and short factual note, and use the preparation checklist.
4. Review and edit the generated text, then print it or download a redacted text copy. The user decides whether and where to share it.
5. For a local question, consult the currently published market notice or contact details of the relevant state marketing department or market committee. This application does not guess the competent office.

No account, role, upload, or backend write is required. The worksheet is React component state only and is cleared on page reload. There is no public report submission, official filing, automated contact, price prediction, licence determination, violation finding, or legal advice.

## Data model and provenance

The versioned schema is `market-auction-transparency/v1` in `src/data/marketAuctionTransparencyData.js`.

- `MarketSource`: stable ID, schema/version, title, issuing authority, jurisdiction, authority level, source type, canonical HTTPS URL, publication/effective dates (nullable when not stated), last-verified date, record status, scope/binding label, summary, and dated change history.
- `TransparencyDisclosure`: stable ID, topic, jurisdiction, authority level, status, binding/scope label, plain-language statement, source ID, schema/version, and dated change history.
- State/local market records and arrival snapshots are separate arrays. They are empty until a primary official record is reviewed; central portal facts are not copied into state fields.

Source validation, stale/future/unknown freshness states, stable-ID deduplication, deterministic search, local observation validation, and export construction live in `src/services/marketAuctionTransparencyService.js`. A source record must have a stable ID, authority, jurisdiction, canonical HTTPS URL, a valid last-verified date, and a dated change-history entry. Publication and effective dates stay null when the source does not state them.

The e-NAM registration-fee statement is expressly limited to e-NAM platform registration. It is not presented as a state trader-licence fee or market-yard charge. AGMARKNET is linked for current figures; this hub does not cache those figures or describe them as a guaranteed transaction price.

## Source review and maintenance

Use primary government or regulator records. Before adding or changing a source:

1. Confirm the canonical page/document and the issuing authority.
2. Record the exact jurisdiction, publication/effective dates when stated, and the date checked.
3. Keep rule text scoped to the source; do not infer local applicability from a national platform page.
4. Add a monotonically increasing record version and append a `changeHistory` item with reviewer rationale.
5. Include the source link and changed-field summary in the pull request. Maintainer review of that pull request is the approval gate; do not publish user-submitted observations as official facts.
6. Run the focused service/page tests, validate all locale JSON, and inspect the rendered source date and stale warning.

The review interval is 180 days for a reference page. A record older than that is marked for review; future or missing verification dates are also surfaced as needing review. This is a maintenance signal, not proof that a source changed or became invalid. Broken links or conflicting state records should be corrected through an evidence-backed maintainer pull request and preserved in version history.

## Privacy and security

- No Aadhaar/PAN, bank details, contact information, credentials, licence number, private address, trader/customer identity, or identity document is needed.
- Notes are not written to local storage, a URL, analytics, or a server. The optional downloaded summary is user initiated and masks common phone/email/ID/account patterns. Pattern masking is not a privacy guarantee; users must review the entire document before sharing.
- Public observations are not accepted or published. No personally identifying report data is shown.
- Do not add file uploads or public reporting without a separate reviewed privacy and authorization design.

## Error and edge states

- No matching records: explain that the hub has no matching verified entry and link to official portals.
- No state/local record: show `unknown` and state explicitly that absence from the hub is not absence of a rule.
- Stale, unknown, or future source date: show a review warning and keep provenance visible.
- Unsupported jurisdiction, invalid date, or sensitive note: block summary generation and show a recoverable message.
- Portal unavailable/offline: the user can still read the static source register and prepare/print a summary; current live market data must be checked at its official portal.
- Conflicting sources: do not resolve automatically; add a source version only after maintainer review.

## Integration and rollback

Routes are `/market-auction-transparency`, `/mandi-auction-transparency`, and `/trader-licence-transparency`. The canonical route is linked from the Services page and navigation. The existing weighbridge guide remains focused on weights/measurement; this feature covers published market information and procedure transparency.

There is no database migration or API write. Rollback is removal/reversion of the route, page, data/service modules, locale entries, and documentation in one code change. No user data migration is needed.

## Manual QA

1. Open the canonical route on desktop and a narrow mobile viewport; verify no horizontal page overflow.
2. Tab through links, filters, checklist, and form. Confirm visible focus and labels; activate reset, print, and download controls from the keyboard.
3. Choose a state with no bundled local record (for example Karnataka). Confirm the UI says coverage is unknown and does not claim no local rule exists.
4. Filter/search to no matches and reset. Confirm an accessible status message appears.
5. Submit the form empty, then with a future date or a phone-like string. Confirm errors appear without writing to storage.
6. Prepare a benign note. Edit the output and confirm dates/source URLs remain visible; download only after reviewing it.
7. Use browser print preview and inspect the output at mobile, tablet, and desktop widths.
8. Disconnect the network after loading the route. Confirm the static register and preparation flow remain available and the AGMARKNET link is clearly external.
9. Change the system date beyond a source’s review interval in a fixture/test. Confirm a stale badge appears without changing the official claim.

## Quality measures

- Every official factual statement maps to one source ID and displays the authority, URL, and last-verified date.
- No state-local fee/auction/licence record is displayed without a dated official source.
- Filter ordering is deterministic; duplicate source IDs collapse to the highest valid version.
- Private notes are absent from persistent browser storage, query strings, and network requests.
- New components retain semantic headings, labels, fieldset/legend structure, status/alert announcements, and visible keyboard focus.
