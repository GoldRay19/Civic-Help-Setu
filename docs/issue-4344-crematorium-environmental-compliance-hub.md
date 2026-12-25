# Issue #4344: Crematorium and Burial Ground Environmental Information Hub

## Purpose and users

The hub helps residents and community groups review public environmental references and prepare a neutral concern summary about a crematorium or burial ground. Facility operators and maintainers can use the provenance records to identify source updates that need review.

The hub does not determine legal compliance, identify the competent authority for an individual facility, accept complaints, upload evidence, or contact an authority. It does not infer a permit, violation, or environmental outcome from missing records.

## User journey and privacy

1. Search official reference records by subject, authority, jurisdiction, or source type.
2. Review issuer, jurisdiction, publication/effective dates where published, last verification date, version, legal/binding status, limitations, and canonical source link.
3. Check whether any facility-specific record has been verified. An empty list is explicitly labelled unavailable and is not treated as a compliance finding.
4. Optionally select a state/UT, concern category, observation date, public facility reference, factual notes, and evidence checklist references.
5. Review the locally generated text summary and confirm any next step using the linked official source. The user controls printing or downloading; there is no submission integration.

Form values remain in React page state only. They are not saved in browser storage, sent to an API, placed in the URL, or included in analytics. The summary applies the existing common PII redactor to notes and the facility label; users must still review the text because address and context redaction cannot be guaranteed. No upload control or identity-document request is present.

## Data model and provenance

`src/data/crematoriumEnvironmentalComplianceData.js` defines schema version 1. Each source has a stable ID, record version, issuer, jurisdiction, source type, authority scope, publication/effective dates (nullable when the source does not state them), last-verified date, canonical HTTPS URL, status, binding-status label, summary, and dated change history. Facility-specific records are deliberately empty until a dated official publication is independently reviewed.

`src/services/crematoriumEnvironmentalComplianceService.js` validates source metadata, classifies source freshness using a 365-day review threshold, filters source records, merges records by stable ID and version, validates worksheet inputs, provides cautious possible-next-step guidance, and builds a dated source-linked preparation summary. The threshold is a content-review reminder, not a legal-validity or applicability rule.

The CPCB SPCB/PCC directory is used only for contact discovery. The CPCB 2015–16 green-crematorium proposal is labelled historical and non-binding. The MoEFCC rules index is only an index; maintainers must link a dated notification before describing a particular rule as applicable. None of these sources establishes facility-specific compliance.

## Authority routing and review

Pollution-related concerns point users to the official CPCB SPCB/PCC directory and tell them to confirm jurisdiction and complaint procedure with the relevant board/committee. Maintenance concerns point to the existing crematorium directory. These are discovery steps only; the page does not assert that a particular body is competent for a facility.

Facility corrections continue through the existing directory correction workflow and remain unverified until reviewed against a dated official source. Updates to the source registry are code-reviewed changes: maintainers should verify the primary source, record publication/effective dates as stated, update `lastVerifiedAt`, increment `version`, append a `changeHistory` entry, and preserve older versions or clearly record supersession. Conflicts or unsupported claims should be held out of the public source list until resolved. There is no runtime source-editing or moderation API in this implementation.

## Maintenance and limitations

- Owner: Civic Help Setu maintainers; review source links and dates at least annually and sooner when an issuing authority publishes a change.
- Keep official source wording and names in their original language. Interface labels use the existing English/Hindi/Bengali/Tamil dictionary fallback; translations are explanatory and do not replace an official source.
- Add a facility record only after confirming that the public record names the facility, identifies the issuing authority, and has a traceable dated source. Never derive compliance status from a directory listing or citizen report.
- Do not add personal reports, family details, private addresses, or uploaded files to public data fixtures.
- Static source data needs no database migration. Rollback is a normal revert of the reviewed code change; no stored user records are affected.
- Quality checks: service and page tests, `npm run build`, and `git diff --check`.

## Manual QA

1. Open `/crematorium-environmental-compliance` on a narrow phone viewport and desktop; confirm cards and form do not overflow.
2. Tab through source search, links, selects, checkboxes, buttons, and the summary action; confirm visible focus.
3. Search for a missing source term and clear the search; the empty state and records should both be announced as normal page content.
4. Select a jurisdiction and concern category and prepare a summary. Confirm the page says it was not submitted and includes dated official source URLs.
5. Enter a phone-like string in notes; confirm the warning appears and the generated summary redacts common patterns. Review it before sharing.
6. Print the page and verify the source citations and preparation summary remain readable.
7. Disconnect the network after loading; the static reference data and local preparation flow should remain usable. External source links require connectivity.
8. Open the existing `/crematorium-directory` correction flow and confirm the hub links there without describing a report as approved or official.
