# Groundwater permit notices (#6115)

Open /groundwater-compliance and choose Open notice guide. This independent resident worksheet sits beside the existing applicant workflow. Its state selection is separate. No permission lookup, legal decision or filing occurs.

## Sources and review

- [Punjab authority](https://pwrda.punjab.gov.in/) lists proposed amendments. Check the Amendments section for proposal 8, final directions and any new invitations. The [2020 draft](https://punjab.gov.in/wp-content/uploads/2020/11/GUIDELINES-GROUNDWATER-12-Nov-.pdf#page=6) illustrates an earlier consultation. Never transfer its dates, fees or delivery instructions to another matter.
- [Goa Act](https://goawrd.gov.in/sites/default/files/The%20Goa%20Ground%20Water%20Regulation%20Act%2C%202002.pdf) describes water scarcity orders and appeals. Check section 20 against the [Goa Rules](https://goawrd.gov.in/sites/default/files/The%20Goa%20Ground%20Water%20Regulation%20Rules%2C%202003.pdf#page=3) and current gazette amendments. Notification dates alone do not establish commencement.

Repository editors verify URLs, authority, territorial scope, dates and wording before merge, whenever corrected and at least every 30 days. No public edit endpoint exists. Keep the stable ID and scope in sources.js. Append a sequential version with UTC check time, reviewer role and editorial reason. Git records attribution and diffs. Retain prior versions. Use null for unknown publication or effective dates. Mark contradictions conflicting and inaccessible links unavailable. Stale or disputed summaries are withheld when loading. One version chain per scope is supported. Register new hosts and workflow mappings in model.js and add boundary tests.

## Privacy and checks

Save stores only checklist flags, dated action labels and a version key in this browser for each workflow. Other users of the browser can access saved drafts. Changed versions block recovery. Clear draft removes the selected copy. Printing includes personal chronology. Keep records private.

Run Vitest on src/features/permitNotices, src/components/groundwater and src/pages/GroundwaterCompliancePage.test.jsx. With keyboard only, open the guide, switch states and check that sources and actions change. Record an event, save, switch back and resume. Verify the print preview contains source URLs and excludes unrelated workspace controls. Test offline loading and retry after reconnecting.
