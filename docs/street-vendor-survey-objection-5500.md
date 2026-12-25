# Street vendor survey, objection, and renewal workspace (#5500)

## Existing application path

Issue #5500 uses the existing Street Vendor Survey Objection workspace at the
`street-vendor-survey-objection` learning route. It does not add a second route
or duplicate case storage. The workspace supports survey-entry status, zone and
zone-change references, certificate category and references, notice issuer,
renewal/objection status, hearings, responses, and user-recorded updates.

## Source and jurisdiction boundaries

The central statutory guidance is linked to the official India Code copy of the
Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act,
2014. Its source record includes authority, jurisdiction, effective date, last
verification date, and version. Each central guidance item references that
source ID and shows the link and verification date in the interface and export.

State rules, local schemes, active TVC jurisdiction, notice dates, renewal
windows, fees, and application channels are not inferred from the central Act.
Users can record a local notice summary, but it is explicitly labelled as a
private, user-entered note that the workspace has not independently verified.
Missing or changed committee jurisdiction requires confirmation with the
relevant local authority.

## Renewal timing

The workspace records dates entered by the user and can flag an explicitly
user-marked delay or an entered certificate expiry date that has passed. It
does not compare a pending renewal with a generic processing period or decide
that a deadline was missed. Users should check a current local notice for any
applicable timeline.

## Privacy and export

Case details remain in browser local storage with an in-memory fallback when
storage is unavailable. Reset removes the saved draft. Masked text and JSON
exports retain source citations and date/version metadata; identity, bank,
contact, and matching free-text patterns are redacted. Review the preview before
printing or sharing. The workspace does not submit an objection, request, or
renewal.

## Tests and manual checks

Focused automated coverage includes missing survey entries, duplicate
certificate references, zone revisions, explicit renewal delay, malformed
dates, changed committee jurisdiction, source-link integrity, multilingual
selection, local draft persistence, and masked exports.

Manual checks:

1. Open the learning route on a narrow viewport and navigate the tabs using the
   keyboard.
2. Add fictional survey, certificate, notice, and hearing details; confirm that
   the central Act link and verification date are visible beside each central
   guidance item.
3. Enter a local notice summary and confirm it is labelled unverified.
4. Set a pending renewal with an old submission date but no local source-backed
   window; confirm the tool does not infer a delay.
5. Mark the renewal delayed or enter a past certificate expiry date; confirm
   the warning asks the user to verify the local status and does not determine
   entitlement or legal validity.
6. Print or download a sample case and confirm identity and bank details are
   masked and the source citation remains present.

## Official source

- India Code, *The Street Vendors (Protection of Livelihood and Regulation of
  Street Vending) Act, 2014*: <https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf>
