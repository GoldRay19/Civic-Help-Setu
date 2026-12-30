# Irrigation Canal Blockage Complaint and Authority Finder (#7885)

## Interactive guide

Available at `/nsoc26-guides/7885` through the auto-discovered NSOC26 guide catalogue. The page provides a jurisdiction-aware report-preparation workflow, checklist, issue scenarios and source-verification fields.

## Routing and safety

- Captures state, district, block, village, canal/branch, issue type, date and a public landmark or known reach.
- Directs users to identify the responsible state irrigation/water-resources department and the project division/subdivision for the specific canal reach.
- Distinguishes routine blockage/damage reports from embankment breach or flood threats that require immediate district emergency escalation.
- Prohibits entering canals, removing debris, operating gates or approaching unstable banks.
- Does not invent the competent local office, complaint number, repair timeline or ownership of a canal reach.

## Official source starting points

- Ministry of Jal Shakti, Department of Water Resources: https://jalshakti-dowr.gov.in/
- State irrigation/water-resources department and district administration portals must be checked for the affected canal project and local reach.

## Verification

- `issue-7885-irrigation-canal-blockage-complaint.test.js` checks required jurisdiction fields, emergency-risk handling and privacy constraints.
- The existing catalogue discovers the guide automatically and excludes test modules from the public guide list.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7885
