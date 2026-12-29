# Drinking-water report provenance explorer (#5603)

## User journey and boundaries

Residents, journalists, ward representatives, researchers and water-supply staff can open a primary-source catalogue, follow the JJM-WQMIS public report link, or inspect a public report JSON file locally. Filters use only the geography, laboratory, sample date, parameters and source metadata present in that file. Each displayed imported report is labelled **user-imported · unverified**. There are no bundled sample-level findings, ward lists, or fabricated laboratory records.

This is an information and provenance tool. It does not assess potability, compare values to standards, diagnose illness, submit a complaint, or represent that a public authority reviewed a user import. A missing value or missing ward is unknown. An imported result applies to its recorded sample and collection date only.

No account is needed to browse. The source correction endpoint accepts only a catalogue ID, source version, revision and enumerated correction reason. The server checks role and jurisdiction for publish/withhold actions. User report files and observations are held in component memory only; they are neither sent to an API nor saved to browser storage. They disappear after refresh or navigation. The local observation form has only a state/UT, district, optional ward, date, category and short note. Exact coordinates, contact details, household identifiers, health details and attachments are out of scope.

## Data contract (schema version 1)

An imported top-level JSON object is `{ "schemaVersion": 1, "records": [...] }`. Each report version contains:

```json
{
  "id": "stable-series-id",
  "version": 1,
  "previousVersion": null,
  "recordOrigin": "user-transcribed",
  "jurisdiction": {
    "country": "India",
    "state": "State or UT from the source",
    "district": "District from the source",
    "block": null,
    "ward": null,
    "supplyZone": null
  },
  "laboratory": {
    "name": "Name printed in the public report",
    "responsibleAuthority": "Issuing authority printed in the report"
  },
  "sampling": { "id": "sample-reference", "date": "YYYY-MM-DD", "sampleType": "as published" },
  "report": {
    "id": "public-report-reference",
    "reportDate": "YYYY-MM-DD",
    "parameters": [{ "code": "parameter-key", "name": "Published name", "value": null, "unit": null, "method": null }],
    "source": {
      "title": "Official document title",
      "authority": "Issuing authority",
      "url": "https://official.example/report",
      "publicationDate": null,
      "lastVerifiedDate": "YYYY-MM-DD",
      "retrievedAt": "YYYY-MM-DDTHH:mm:ss.sssZ",
      "checksum": null
    }
  },
  "notices": [{
    "id": "notice-reference",
    "title": "Public corrective notice title",
    "authority": "Issuing authority",
    "publishedDate": "YYYY-MM-DD",
    "url": "https://official.example/notice",
    "status": "published",
    "relatedReportId": "public-report-reference"
  }]
}
```

`value: null`, absent ward, block, zone, publication date, unit or method means **not supplied**. It is never replaced with an estimate. Related notices are separate linked records and may be published, superseded, withdrawn or unavailable. Every report needs a source URL, source authority, report date, sample date and last-verified date. The importer rejects unknown fields, non-HTTPS links, malformed dates, duplicate parameter keys, oversized imports and future dates. Exact duplicate report versions are collapsed. Conflicting copies of one ID/version are held as import issues. Version 2+ must point to the previous integer version; an import missing a preceding version is visibly flagged. Older versions remain in the import and are not overwritten.

The catalogue and the user-imported records are separate data layers. Source catalogue review history is stored in the `waterQualityReportSourceReviews` Firestore collection through the existing review transaction/audit pattern. An import is not promoted to an official record by this workflow. Community observations use a separate in-memory shape and never appear in the laboratory report list.

## Sources and provenance

Primary source catalogue links and dates were checked on 2026-12-28:

- JJM-WQMIS public reports: <https://ejalshakti.gov.in/WQMIS/Main/report>. The official portal identifies the Department of Drinking Water and Sanitation, Ministry of Jal Shakti. The page is a dynamic public portal; the app does not copy its current totals or assume that its summary has ward-level coverage.
- JJM guidelines index, listing the Drinking Water Quality Monitoring & Surveillance Framework: <https://jaljeevanmission.gov.in/guidelines?page=1>. The listed framework date is 2022-01-05. Programme guidance does not replace state/local procedure.
- JJM-WQMIS User Guide: <https://ejalshakti.gov.in/WQMIS/Home/DownloadUserManualPDF>. The publication date was not confirmed and is stored as unknown.
- Press Information Bureau release, Ministry of Jal Shakti, 2025-12-04: <https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887&lang=1&reg=3>. It describes WQMIS and public-domain reporting. Its historical sample figures are not treated as current local results.

The site review date is a manual link/source review timestamp, not proof that an underlying report is complete, current or authoritative. A review older than 90 days is queued as stale for editorial review. Public users can submit a bounded broken/changed/conflict flag. Flags contain no free-text narrative or reporter identity. Only an authenticated admin whose jurisdiction matches the source can publish or withhold a catalogue item. Review changes use immutable revision events in the existing shared review store. This is a source-review queue, not a lab-result certification process.

## Maintenance and limitations

The Civic Help Setu maintainers own the source catalogue and review queue. The issuing government department or institution remains the source/data owner. Maintainers should review the JJM-WQMIS portal and official source links at least every 90 days and after a reported change. A maintainer should record a new source version instead of silently replacing an old source. Validate the issuing authority, relevant state/UT, document date, portal path and any stated corrections before publishing a source change. Review unexpected source changes manually; the app does not scrape the government portal or run unattended link probes.

There is no confirmed stable public machine-readable API or import file contract in this feature. The local JSON adapter therefore requires a user to transform/copy a public report into the documented schema. It does not claim that every report is captured. The current national portal may expose state/UT reporting while ward or sample-level fields vary by report. Ward coverage is unknown until a report itself identifies it. State/UT water-supply procedures and the competent local authority need direct confirmation for the chosen locality.

Quality targets: every catalogue claim has an authority URL and a checked date; an old source is queued after 90 days; no missing measurement is converted to a safety status; user imports never leave the browser by default; and import, review endpoint, accessibility, and version checks run in automated tests before release.

Imported files and observations are memory-only and have no server retention, backup or user recovery. Exported JSON includes imported report fields and source URLs. Review those values before sharing. No private drafts are included in public dashboards or analytics.

## Migration and rollback

No database migration is needed for user imports. The only persisted additions are source review documents and revision event documents under the new Firestore collection. Removing the route stops new feature access; review history can remain archived. To roll back a source entry, add a new version with a correction/withheld state instead of deleting prior revision events. Existing water-quality collections and routes are not changed.

## Manual QA

1. Open `/learn/drinking-water-lab-report-provenance` with a keyboard; tab through source links, review controls, filters, import and observation form. Confirm visible focus and labels.
2. On mobile width and at 200% zoom, confirm the layout reflows. The report table may scroll horizontally inside its labelled region; the whole page must not overflow.
3. With the network disconnected, verify the source list remains visible, review status reports offline/unavailable, and no report records are invented.
4. Import a valid public JSON report; confirm the result is labelled user-imported and unverified, source and sample dates are shown, null parameter is “Not supplied · unknown”, and no safety classification appears.
5. Import a malformed, oversized, future-dated, duplicate-conflict and version-gap file; verify a clear recoverable issue and no silent overwrite.
6. Add a coarse observation; confirm its “local only” status and confirm refresh removes it. Try a phone number, home address or credential in the note and confirm validation blocks it.
7. Report a broken source link as a public user; verify only the catalogue ID/reason/revision is sent. As an out-of-scope admin, verify publish/withhold is rejected. As an authorized jurisdiction admin, verify a source decision increments the revision and writes the audit event.
8. Export filtered imports and confirm source references and the unverified disclaimer are present. Clear imports and verify the page returns to the empty coverage state.
