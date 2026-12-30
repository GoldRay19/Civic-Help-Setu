# Farm Machinery Subsidy Application Document Checklist (#7883)

## Interactive guide

Available at `/nsoc26-guides/7883` through the existing NSOC26 guide catalogue. The session-only workflow collects state, district, applicant type, scheme year, machinery category and the official application source.

## Checklist and safeguards

- Directs users to identify the current scheme and scheme year before relying on eligibility, equipment lists, rates or application windows.
- Distinguishes individual farmers, groups/SHGs, cooperatives/FPOs and Custom Hiring Centre/Farm Machinery Bank applicants.
- Requires confirmation of approved equipment/dealers, prior-approval rules, beneficiary contribution, district allocation and the current document list.
- Flags closed, unpublished or unverified windows instead of presenting them as open.
- Does not hard-code subsidy percentages, ceilings, funding availability or approval timelines.
- Warns against agent payments and does not collect identity, land or bank documents.

## Official sources

- Department of Agriculture and Farmers Welfare, DBT Agriculture Mechanization: https://agrimachinery.nic.in/
- PIB, National Farm Mechanisation Policy (11 August 2026): https://www.pib.gov.in/PressReleasePage.aspx?PRID=2297647&lang=1&reg=48
- The state agriculture department and district nodal office remain authoritative for current local windows and allocations.

## Verification

- `issue-7883-farm-machinery-subsidy-checklist.test.js` checks workflow fields, no hard-coded subsidy rates and official source/privacy boundaries.
- The existing NSOC26 catalogue automatically exposes the guide and its interactive checklist.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7883
