# Public market inspection index

Open **Browse market records** in the Food Safety Workspace at `/food-safety-workspace`. Residents can read public summaries without starting a case. Use the picker to switch between the Kargil inspection, Delhi water report and national licence guide. The checklist describes personal preparation only. Official submission and decisions stay with the linked authority.

## Coverage and limits

- [Kargil district inspection](https://ladakh.gov.in/adc-conducts-market-checking-at-kargil/) covers a market visit on 24 February 2023, published on 27 February. The [Ladakh grievance portal](https://grievance.ladakh.gov.in/) handles district concerns.
- [Delhi Jal Board surveillance report](https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/universal-tab/water_samples_collection_reports_on_10.03.2023_to_27.03.2023_1.pdf#page=14) identifies a location near a market in the Dwarka laboratory row for 14 March 2023. Use the report date because the upload date is unknown. Avoid household addresses. Refer water concerns to the [board’s complaint instructions](https://delhijalboard.delhi.gov.in/sites/default/files/inline-files/sap_2026.pdf#page=7).
- [FSSAI release](https://fssai.gov.in/upload/uploadfiles/files/Press%20Release_Food%20Safety%20Connect%20App%20QR%20Code.pdf) and [Food Safety Connect](https://foscos.fssai.gov.in/consumergrievance/general-information) cover national guidance and certificate checks. Registration alone cannot establish food safety.

This is a selected historical archive. No live inspections, water safety determinations, personal reports or automated link checks are provided.

## Maintenance

Report corrections with the public ID, source URL and report page in a repository issue. Exclude private information. Maintainers verify the original and destination at least every 90 days and after corrections. Only reviewed repository changes publish records. Git history records authors, review dates and changes.

Append revisions in records.js with the same stable ID and office, a higher integer version, title, HTTPS source, publication or report date, UTC checked timestamp to seconds, status, summary and reviewer note explaining the change. Preserve previous versions. Update shared timestamps only when every affected link was checked. Add new jurisdiction mappings in model.js before adding records. The validator rejects duplicate versions and reused source/date pairs across IDs.

Use verified only for checked excerpts. Retain the last URL and mark unavailable, conflicting, incomplete, unverified or superseded where appropriate. Age since review triggers a stale warning after 90 days. Invalid data blocks loading. For rollback revert the integration commit. No dependencies or database migrations are required.

## Verification

Run Vitest for the marketIndex directory, FoodSafetyWorkspace and both foodSafety service suites. Open with Enter and Tab to the official links. Tick a step, change records, return and reload. Reopening should recover only that record’s ticks. Check clearing and offline messaging. At mobile width verify the selected title wraps below the picker. Print preview should include selected citations and exclude unrelated private cases. Session storage contains boolean choices by ID and version. Clear reviews on shared devices.
