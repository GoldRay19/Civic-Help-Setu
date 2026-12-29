# Government Hospital Biomedical Waste Disclosure Index

Issue #5622 adds the learning route `/learn/hospital-biomedical-waste-disclosure`.
The index links to published authority documents and displays their metadata.
It does not certify compliance, determine legal rights or submit applications.
The initial catalog is a small set of records, not a national inventory.

## Data model

The feature lives in `src/features/hospitalBiomedicalWasteDisclosure/`.

| Entity | Fields |
| --- | --- |
| Jurisdiction | ID and name |
| Authority | ID, name, jurisdiction ID, approved publication hosts |
| Facility | ID, name, jurisdiction ID, government ownership |
| Document | ID, series ID, index version, authority and facility IDs, jurisdiction ID, type, title, reference, official URL, optional PDF page and SHA-256 digest |
| Dates and status | Publication date, authorization start and end, retrieval timestamp, editorial review date, availability |
| Source check | Check timestamp, availability, optional digest, changed flag |

Dates absent from the source remain unknown. An index version is a snapshot
number, not an assertion that the issuer numbered its document. Authorization
expiry is evaluated against the published end date. An incomplete period does
not establish current authorization. A reviewed source means the metadata was
reviewed, and does not establish compliance. Source checks and reviews older
than 90 days are marked stale. Unavailable, conflicting and changed sources
have separate states. Previously published versions remain visible.

The initial sources include the [DPCC authorization for Babu Jagjivan Ram Memorial Hospital](https://bjrmh.delhi.gov.in/sites/default/files/bjrmh/our-services-files/bmw_reg_certificate_bjrmh.pdf),
the [CPCC renewal for Government Medical College and Hospital](https://www.gmch.gov.in/sites/default/files/documents/authorisation%20under%20Bio-Medical%20Waste.PDF),
the [Rajasthan show cause notice](https://www.greentribunal.gov.in/sites/default/files/news_updates/Report%20in%20O.A.%20No.74-2021%2011-11-2021.pdf#page=21),
and the [joint inspection report for Lady Dufferin Victoria Hospital](https://www.greentribunal.gov.in/sites/default/files/news_updates/1755491774_pagenumber%20%281%29.pdf#page=98).
The notice and inspection are tribunal-hosted annexures. Follow the page links to
inspect the report. Check the issuing authority for later records.

## Editorial updates

The local operator tool stages metadata and publishes reviewed snapshots.
Run it with Node in a trusted operator environment. Restrict filesystem access
to the state file. The tool relies on operating-system access controls and
must not be exposed as a public endpoint. Use a separate state file outside
the repository for pending records. The browser receives only published
metadata and non-sensitive conflict markers.

From the repository root, set `tool` to the feature's `editorial-cli.js` path
and `state` to a private state file path. The following commands illustrate
the workflow.

```sh
tool=src/features/hospitalBiomedicalWasteDisclosure/editorial-cli.js
state=/private/tmp/hospital-disclosure-state.json
node "$tool" "$state" init
node "$tool" "$state" check bjrmh-auth-v1
node "$tool" "$state" stage /path/to/public-metadata-array.json
node "$tool" "$state" review new-record-id hold legal_ambiguity
node "$tool" "$state" review new-record-id approve --confirm-publication-and-review
node "$tool" "$state" resolve conflicting-record-id --confirm-resolution
node "$tool" "$state" publish src/features/hospitalBiomedicalWasteDisclosure/publishedIndex.js
```

Review the official source, facility and jurisdiction, dates, reference and
document type before approving. Use `hold` with `conflict`, `sensitive`,
`legal_ambiguity` or `source_update` when review is needed. Use `reject`
to remove a pending record. Resolve conflicts only after checking the
competing sources. A conflicting version cannot be overwritten. Stage a new
version after resolution when a correction is needed. Review and commit the
generated snapshot through the normal code review process.

A feed is a JSON array of public document metadata matching the schema in
`schema.js`. Add approved authorities and facilities to `catalog.js` through
review first. The adapter rejects unexpected fields, invalid dates, mismatched
jurisdictions and unapproved hosts. It deduplicates identical versions and
holds new versions for review. The source reader fetches only approved HTTPS
hosts, rejects redirects, limits response size and computes a SHA-256 digest.
The first successful check establishes a baseline when no digest exists.
A changed digest flags the source for review. Supply the new digest on a
reviewed replacement version. A successful HTTP response does not establish
publication or legal validity.

## Privacy and evidence

Only public document metadata is indexed. Do not submit patient records,
staff contact details, signatures or other personal information. The schema
rejects unexpected fields and common contact patterns. Human review remains
necessary. Session-only observation markers stay in browser memory and are
excluded from evidence exports. JSON exports contain the selected official
metadata, source links, review dates and index states. They do not include
source PDF contents or user observations.

## Verification

Run `npx vitest run src/features/hospitalBiomedicalWasteDisclosure` and
`npx eslint src/features/hospitalBiomedicalWasteDisclosure src/learn/routes/hospital-biomedical-waste-disclosure.js`.
