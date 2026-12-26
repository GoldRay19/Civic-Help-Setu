# Office visit routes (#6141)

Open **Office accessibility and facility directory → Plan an office visit**
at `/office-directory`. The route planner uses published office descriptions.
The wider facility filters below it keep their existing data and scope.
A record check is not an on-site accessibility audit or a live queue feed.

## Published coverage

- [District Court Vadodara, History](https://vadodara.dcourts.gov.in/about-department/history/)
  describes the Diwalipura building, public lifts, ramp, wheelchairs and five
  filing floors. 19 March 2018 is the building-use date. The court page was
  available through indexed text during review. Confirm gate, lift and queue
  details with the district court before travelling.
- [UIDAI announcement, 22 August 2019](https://uidai.gov.in/images/Revised_Press_Release_UIDAI_on_ASKs_220819.pdf)
  covers the Akshardham pilot and national token and counter process.
  [Ministry release, 1 January 2020](https://uidai.gov.in/images/pressrelease/Press_Release_Jan_2020_English.pdf)
  lists the site at entry 9 and describes seated waiting. This does not establish
  current operation, branch-specific lift access, fees or a reserved queue place.

## Editorial review

1. Confirm the office and service with its issuing authority. Add a unique ID,
   scope, authority, jurisdiction and approved host to model.js. Keep agency and
   district facts separate. Never infer local facilities from general guidelines.
2. Add a record to directory.js. Append sequential dated versions with a public
   title, URL, effective or publication date label, UTC check time, status and
   reviewer rationale. Use only entrance, assistance, lift, queue and counter
   facts. Omit unknown stages. Supply service and floor pairs with counter facts.
3. Later versions update only named fields. Mark replaced material superseded,
   conflicting accounts conflicting and inaccessible sources unavailable.
   Recheck on changes and before the shared 180-day audit threshold. A new
   citation check does not turn a historic description into current guidance.
4. Maintainers review corrections in Git. Give the public URL and affected step
   only. Git records reviewer changes, timing and reasons. No visitor control
   can publish or modify records. UI labels use officeVisit language keys with
   English fallbacks. Preserve official source wording and attribution.

## Verification and privacy

Run Vitest for officeVisit, AccessibleOfficeDirectoryPage, facilityDirectoryService,
accessibilityPlannerService, ddrs and sipda. Tab through the directory on a
narrow screen. Select Civil courts and expect Second floor. Save a check,
switch to Family courts and verify isolation. Return to Civil courts, restore
and print. Expect only that plan, citations and unofficial statuses. Check
offline, unavailable storage, retry, and missing facility messaging.

Only explicit saves write numeric check choices to session storage. The key
identifies office, counter and versions. Clear each saved plan on shared
devices. No geolocation, uploads, accounts or personal identifiers are required.
Revert the feature commit to roll back. No dependency or schema migration.
