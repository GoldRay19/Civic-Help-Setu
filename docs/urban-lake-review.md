# Urban lake project records

Open **Explore lake projects** on `/waterbody-restoration` or `/waterbody-tracker`. The existing local milestone tracker and wetland review remain independent. This archive connects reported contract phases to sample locations and published community responses. It makes no recreational safety determination.

## Provenance and gaps

- The [Karnataka Urban Development affidavit](https://www.greentribunal.gov.in/sites/default/files/news_updates/AFFIDAVIT%20DT.%2014.05.2020%20BY%20URBAN%20DEVELOPMENT%20IN%20OA%20NO.%20125%20of%202017%20%28COURT%20ON%20ITS%20OWN%20MOTION%20VS%20STATE%20OF%20KARNATAKA%29.pdf) covers tender progress in OA 125/2017. Its annexed response about the Varthur pipeline describes objections and a joint inspection. Do not classify this as approval or a consultation invitation.
- The [Joint Committee progress report](https://www.greentribunal.gov.in/sites/default/files/news_updates/Progress%20Report%20of%20the%20Joint%20Committee%20in%20OA%20No%20111%20of%202020%28SZ%29.pdf) identifies BDA, the basin, desilting work orders and proposed wetlands on printed pages 34–35. Section 5 and Table 1 give the September 2020 sampling window, points and units. Preserve channel and inlet labels. Exact point dates and laboratory attribution remain unconfirmed.
- September–October 2020 is an editorial two-month window. A month without a campaign start in the archive is flagged for review. No monitoring frequency is assumed. No verified completion certificates, original tender packages, signed work orders, approved plans, specific targets or consultation invitations were indexed.
- [Janaspandana](https://ipgrs.karnataka.gov.in/) is an external Karnataka grievance channel. Confirm the current responsible agency there. The category and date remain in component memory. Changing lakes or leaving discards them. Only public measurements enter CSV and only project content enters the print summary.

## Updating

Review sources at least every 90 days and when an amendment arrives. Confirm jurisdiction, scope, units and dates against the cited document. Update records.js through reviewed commits. Preserve prior versions and record rationale in Git. Use a unique lake ID, public case reference and dated phases linked by source key. Source date is the document date. Supply null for unavailable URL or date. Keep checked in UTC to seconds. Add new authority mappings and validators before expanding beyond Bengaluru.

Each point has a campaign start and end, location, optional laboratory, source and numeric parameter map. Define units in model.js before adding new parameters. Append notices, responses, targets or contract documents by kind with increasing integer version, date, detail and source. Versions within a kind must belong to the same amendment chain. Split unrelated chains before adding them. Duplicate versions block loading. Keep unverified material out of the published archive.

Run Vitest for src/features/lakeReview, WaterbodyRestorationWorkspace and waterbodyRestoration service tests. Check keyboard search, parameter changes, CSV, mobile layout, failed retrieval and retry. Prepare an observation, switch lakes and confirm it disappears. Print preview must exclude the observation and existing tracker data. No new dependencies or database migrations.
