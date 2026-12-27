# Hawker zone explorer (#6086)

Go to /municipal-hawker-stall-allocation-notice-guide and select Explore hawker records. The original general checklist remains separate. The explorer compares public stages and provides a private worksheet. It never searches by identity, assigns sites or transmits objections.

## Review the records

- [MCD portal](https://mcdonline.nic.in/stvendor/web/citizen/info) describes a missed survey route. Do not use it as a blanket correction or appeal route.
- [Delhi scheme](https://mcdonline.nic.in/stvendor/web/citizen/common/documents/stvscheme#page=27) was published on 4 October 2019 and says it took effect on publication. Check clauses 1.1.17 and 3.3.3 and look for newer amendments before interpreting an invitation.
- [NDMC survey](https://ndmc.gov.in/svs.aspx) provides lists. Never import vendor entries. [Committee minutes](https://www.ndmc.gov.in/departments/Departments/Enforcement/others/minutes-of-tvc-meeting-08.07.2020.pdf#page=2) and [council records](https://www.ndmc.gov.in/council/Resolutions%202007/year%20wise/2014/27_08_2014%20final.pdf#page=109) give historical context. Meeting dates do not establish publication dates. No current draw, deadline or individual allotment is confirmed.

Repository editors check each official link and issuing body before merging, after changes and every 30 days. Keep stable IDs in sources.js. Append sequential versions with UTC check time, reviewer role and change reason. Git retains attribution and diffs. Null dates are unknown. Mark conflicts conflicting, broken links unavailable and pending reviews unverified. Stale and superseded summaries are withheld on load. Add a new scope and official host in model.js for each additional record chain. Verify the local authority before sharing a scheme across workflows.

## Privacy and tests

Only explicit Save writes dated predefined actions, checklist flags and a version key to browser storage per account and workflow. Guests share the guest scope. Browser data is not encrypted. Clear each draft on shared devices. A changed source version blocks recovery. The explorer print button includes its own chronology and references and excludes unrelated private notes.

Run Vitest for src/features/hawkerExplorer, src/pages/HawkerStallAllocationGuide.test.jsx and src/features/streetVendorSurveyObjection. Use Tab and Enter to open the explorer and check focus on the selector. Switch between MCD and NDMC and verify separate sources and drafts. Save, reload, resume and clear. Check offline, denied storage and narrow print preview. Confirm no list of personal records appears.
