# Street vendor city and TVC directory · #3783

## Scope

This directory extends the existing street-vendor survey and certificate workspace. The central Act guidance, local implementation notes, private case record, evidence checklist, hearing timeline, and masked printable export remain in that workspace. The directory adds a city/local-body search for published official contact routes. It does not create another case workflow or decide certificate rights, survey status, vending-zone access, or appeal outcomes.

## Verified city record

The current record is limited to the Municipal Corporation of Delhi (MCD) street-vendor citizen portal. The MCD portal publishes Citizen Response Centre/help-desk number **155305** and `support-mcd@mcd.nic.in`. The directory labels these as portal support and says that they are not direct Town Vending Committee (TVC) contacts. The source does not publish a direct TVC phone or email, so the UI asks users to confirm the responsible ward/zone committee and filing route with MCD.

The entry applies to MCD areas only. It does not identify the local body for every place in Delhi and must not be used as an NDMC or other authority contact. The record was checked on 25 December 2026 at [MCD's Street Vendor Citizen Portal](https://mcdonline.nic.in/stvendor/web/citizen/info). The central framework is linked separately to the [Street Vendors Act, 2014 on India Code](https://www.indiacode.nic.in/handle/123456789/2122).

No city-specific right, deadline, renewal period, fee, or hearing window is added from the MCD contact page. Those items require the applicable current State/UT rule or city notice. Searching a city with no indexed record displays a clear no-verified-contact state; maintainers must not fill the gap using unofficial directories or user reports as confirmed contacts.

## Freshness and provenance

Every city entry references a source record with authority, jurisdiction, URL, publication/effective-date status, version note, and last verification date. Contact records are marked stale after 90 days without re-verification. Missing, malformed, or future verification dates display as unverified. Review the source page and confirm that the contact still serves the described purpose before refreshing its date.

The accessible list is the directory view. No verified public TVC office coordinates are currently indexed, so the feature does not plot a map pin. Do not infer an office location from a city name or a general municipal address.

## Privacy and maintenance

City search is transient and is not saved or sent to an API. Existing case notes and chronology stay in browser storage and remain under the user's control; exports use the workspace's masking rules. A city directory record must contain public authority information only. Never add a vendor's name, stall location, survey reference, phone number, or personal case details.

To add a city, verify the direct contact or portal support route on an official ULB/TVC/state-government source. Add a stable record ID, city and local-body scope, contact purpose, direct-TVC-contact status, canonical source ID, URL, and verification date. When no direct TVC contact is published, record that absence explicitly and identify only the official general support route that the source actually publishes. Add tests for city matching, unsupported-city empty state, and the 90-day freshness boundary.

## Verification

Run:

```bash
npm exec vitest run src/features/streetVendorSurveyObjection/caseEngine.test.js src/features/streetVendorSurveyObjection/StreetVendorSurveyWorkspace.test.jsx src/features/streetVendorSurveyObjection/StreetVendorSurveyWorkspace.ssr.test.jsx
```

Manual QA: choose English, Hindi, Bengali, and Tamil; open **Statutory vs. Local**; search Delhi and confirm the help-desk scope and source date; search an unindexed city and confirm the empty state; use only the keyboard to reach the search field and official link; print a case chronology and verify that the city search is not included as private case data.
