# Rural Electricity Transformer Fault Reporting Guide (#7886)

## Interactive guide

The guide is available at `/nsoc26-guides/7886` through the existing auto-discovered NSOC26 guide catalogue. It provides a session-only report-preparation workflow, checklist, scenario guidance and source-verification fields.

## Safety and routing

- Leads with a keep-away warning: never touch, open, climb, inspect closely or attempt to repair a transformer or wiring.
- Directs immediate danger, fire or injury to local emergency responders and the DISCOM emergency fault channel.
- Uses state, district, block, village, utility and public-landmark fields to help identify the responsible DISCOM without collecting a private address.
- Requires the user to confirm the service area from a recent bill or official utility directory.
- Explains acknowledgement retention and the conditional escalation path through the DISCOM grievance forum and State Electricity Ombudsman/SERC.
- Does not invent local complaint numbers, service timelines, repair guarantees or utility assignments.

## Official source starting point

- Central Electricity Authority, Distribution Planning and Technology: https://cea.nic.in/divisionPage/528?lang=en
- State DISCOM and State Electricity Regulatory Commission sources must be selected and verified for the relevant service area. The page includes source verification fields rather than hard-coding a generic state contact.

## Verification

- `issue-7886-rural-transformer-fault-reporting.test.js` checks workflow fields, safety language, official CEA source and privacy constraints.
- The existing NSOC26 catalogue discovers root-level guide modules and excludes `*.test.js` files from the user-facing list.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7886
