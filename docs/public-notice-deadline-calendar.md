# Public notice deadline calendar (#6140)

Open **Public Notice Archive → Open deadline calendar** at
`/public-notice-archive` or `/notice-archive`. The calendar has a separate
month filter and loads curated records independently of the archive API.
It offers historical evidence and preparation help only.

## Source review

- New Mangalore Port Authority, Berth 12 inspection enquiry.
  [Corrigendum 1](https://newmangaloreport.gov.in/sites/default/files/2025-10/Corrigendum%201.pdf)
  and [corrigendum 2](https://newmangaloreport.gov.in/sites/default/files/2025-10/Corrigendum%202.pdf)
  record successive 17, 24 and 28 October 2025 submission dates. The
  original date is quoted in the amendment. Track opening separately.
  Neither amendment establishes a holiday adjustment.
- [Janakpuri Super Speciality Hospital, clause 9 and schedule](https://health.delhi.gov.in/sites/default/files/Health/circulars-orders/wjsshs_19.pdf)
  supplies a receipt cut-off and a conditional next-working-day rule. Use
  the effective receipt date because the issue year in the scan is unclear.
  Do not transfer this rule to interviews or other Delhi offices.
- [Ministry of Ayush, paragraph 2](https://ayush.gov.in/resources/pdf/careers/Advertisement_for_various_posts_of_NCISM-2026-English_hindi.pdf)
  counts from an Employment News publication. The trigger remains unverified.
  Confirm the publication and the applicable Central Government holiday
  calendar in Delhi with the ministry. No date is calculated from the issue date.

## Maintenance

1. Verify reference, issuer, jurisdiction, event and clause against the official
   PDF. Register new authority scopes and approved hosts in model.js. Bind
   holiday explanations to the exact notice reference. Do not generalize
   holidays across authorities or infer closures from weekends.
2. Append versions in sources.js. Preserve prior records. Each version needs
   a sequential number, issue or effective date, dated UTC check, status,
   official source title and URL, reviewer note, and the applicable rule key
   or null. Use YYYY-MM-DD HH:mm as printed. Leave unresolved dates null.
   Record previous closing and separate opening where supplied.
3. Review the change through Git. Cite the instrument and explain the revision.
   Git records author, timestamp and reason. Flag inaccessible publications
   unavailable, uncertain facts unverified and discrepancies conflicting.
   Recheck on amendments and within 90 days. Unresolved entries remain
   inspectable even when a date cannot be promoted to the agenda.
4. Run Vitest for noticeCalendar, PublicNoticeArchiveWorkspace,
   publicNoticeArchiveService, publicServiceHolidayCalendarService,
   DeadlineCalendar and noticeDeadlinePlannerService.

## Manual checks and privacy

Use the keyboard to select October 2025 and inspect both port amendments.
Confirm the earlier one is superseded and the closing time differs from
opening. Save a check, switch to Unresolved, verify draft isolation, then
restore the original. Print preview should include only that notice, its
citations and unofficial checks. Verify mobile wrapping, offline messaging,
retry and blocked storage.

Explicit saves store only boolean checks in session storage, keyed by public
notice and versions. Clear removes the selected draft. No uploads, submissions,
new dependencies or database migration. Revert the feature commit to roll back.
