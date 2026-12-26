# Municipal hoarding explorer

Open Learn → Municipal hoarding permissions and inspection notices at `/learn/hoarding-notices`. The learning registry discovers the route. No account, upload or location permission is needed. Reports are private previews. Residents call the official channels themselves.

## Archive

- [Mumbai publication register](https://portal.mcgm.gov.in/irj/portal/anonymous/qlpressrelease?guest_user=english) lists the D ward document on 13 January 2025 and H/West on 12 October 2024. In records.js see D rows 1 and 3 and H/West rows 1 and 3, reference SL/OD/148/Advt. The D heading predates its cited October orders. Keep the conflict warning pending clarification.
- The ward tables establish listed dimensions but omit units and validity for the selected entries. Keep dates null. The map opens a public area search only. MSRDC is a land reference, not a finding of exclusive road responsibility.
- The 2025 municipal outdoor advertisement policy sections 4.6 and 4.20 cover fee categories and structural review. The public awareness tender is independent of individual permissions. No site-specific audit, fee amount, renewal, suspension or removal document is confirmed in this initial selection.
- Verify [BMC civic complaints](https://dm.mcgm.gov.in/central-complaint-registration-system) and [Ministry of Home Affairs emergency guidance](https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss) before changing the hand-off. Never copy contact lists or private advertiser details.

## Review and verification

Recheck links and publication dates every 90 days or after an amendment. Update UTC timestamps individually when only some sources were checked. Use null for unavailable URLs or unknown dates. Confirm authority and allowlist before adding jurisdictions. Keep a single permit ID with arrays of verified wards and agency labels. Append a full snapshot in notices with increasing integer version, kind, source key, row, dimensions, dated note and explicit start/end dates where available. Preserve previous snapshots. Never use list publication as the permit start. End dates are inclusive in India. Duplicates and invalid date ranges block loading. Record corrections and reasons through reviewed Git commits.

Run Vitest against src/features/hoardings and src/learn/LearnRoutes.test.jsx. Tab to Ward, select H/West and search Mahim. Confirm a single result, boundary warning, map and linked source. Prepare a dated observation. Preview print and verify unrelated listings and observations are excluded. Reset filters. Test missing URLs, failed loading, amended versions and midnight boundaries with fixtures. No migration or new dependency required.
