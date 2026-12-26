# Publication calendar (#6143)

Open **Data Quality and Lineage → Open publication calendar** at
`/data-quality-lineage` or `/dataset-quality-portal`. The panel is an independent,
manually curated national archive. It does not query the ministry in real time,
report a breach, submit requests or change a publisher's data.

## Sources

- [MoSPI Advance Release Calendar 2025–26](https://mospi.gov.in/sites/default/files/ADVANCE_RELEASE_CALENDAR_2025-26.pdf),
  pages 1–2. The effective date is the start of the calendar's financial year.
  Scheduled dates are distinct from the data period and the date checked.
- [April CPI bulletin](https://mospi.gov.in/sites/default/files/press_release/CPI_PR_13May25.pdf)
  and [May CPI bulletin](https://mospi.gov.in/sites/default/files/press_release/CPI_PR_12Jun25.pdf).
  The latter contains both provisional May and final April information.
- The scheduled April infrastructure performance review is an unmatched entry.
  This describes our index only. Check with MoSPI for the underlying document.

## Editorial review

1. Maintainers verify the official PDF, issuing department, reporting month and
   applicable scope. Only in-mospi national records are supported. Add a separate
   authority, URL policy, time zone and tests before adding another jurisdiction.
2. Edit sources.js in a reviewed pull request. Each unique scope, series and
   YYYY-MM period contains schedule and publications arrays. Append dated versions
   in order. Retain previous versions and include the document title, URL,
   reviewer rationale, UTC verification time and status. Each schedule version
   needs an effective date, page and expected date. Each release needs a publication
   date and edition. Do not substitute an upload timestamp for the publication date.
3. Compare the first publication against the latest schedule. Later revisions
   supersede previous editions without resetting that first date. Conflicting
   same-day versions require review. An unmatched date enters follow-up after
   the end of the scheduled day in India. An empty publication list is valid.
4. Recheck on calendar amendments and within 90 days. Mark unreachable sources
   unavailable and uncertain ones unverified. Review stale or conflicting records
   before drawing conclusions. Submit public citation corrections via repository
   issues without personal details. Git and PR reviews retain authorship, timing
   and change history. There is no browser endpoint for public edits.

## Verification and rollback

Run Vitest for releaseCalendar and DataQualityLineageWorkspace. Tab through the
filter, select April CPI and check for the May and June editions. Save one check,
select another period and verify isolation. Return and restore. Print preview
must contain only that release's citations and unofficial checks. Test storage
denied, offline and narrow widths. The filter should include the unmatched
infrastructure row and any records due for source review.

Only boolean checklist values are saved on request in session storage, keyed
by public record and versions. Clear removes the selected draft. No uploads,
new dependencies or schema migrations. Revert the feature commit to roll back.
