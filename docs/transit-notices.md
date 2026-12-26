# Transit accommodation notices

Open the [urban rehabilitation guide](/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference) and choose **Browse BDD notices**. The existing preparation form remains separate. Search for Mumbai Board, BDD, the project locality in English or Marathi, or the public reference. The checklist stays in memory for the selected project. Printing includes blank checks, public summaries and citations. No personal details are required.

## Archive and limits

- [MHADA release 39/3223922](https://mhada.gov.in/sites/default/files/PR-MHADA_to_hand_over_827_Rehab_Flats_in_Worli_BDD_Chawl_Redevelopment_Project_to_Eligible_Residents_from_May_21-dtd-27-05-2026.pdf) is dated 20 May 2026 in its English text. Use the document date, not the file name, as the notice date. Distinguish the earlier D/E handover from the F/G/H distribution announcement. The detailed office timetable and current service availability remain unverified.
- [Naigaon project register](https://www.mhada.gov.in/en/node/2367) identifies the 13A and 15A draw on 27 April 2026. The register includes a correction without a verified connection to that draw. Do not index beneficiary documents or infer a supersession from adjacent entries. Names and dates are public project references only.
- [Mumbai Board directory](https://mhada.gov.in/en/contacts/mumbai-board) identifies the BDD cell. Confirm the objection office, applicable order and filing deadline for the specific project. The [Lokshahi Din rescheduling notice](https://mhada.gov.in/sites/default/files/PR-MHADAs_18th_Lokshahi_Din_Rescheduled_to_June_9-dtd-09-06-2026.pdf) concerns a past grievance session and excludes appeals. No submission happens here.

## Editorial procedure

Report corrections using the project reference and public source only. Omit private addresses, household lists, identity documents and individual disputes. Check the issuing office, phase, attachments and notice dates. Review translations independently. Record reasons and reviewer attribution through reviewed Git changes.

Maintain archive.js with unique source keys, HTTPS MHADA URLs, UTC checked timestamps and separate document, publication and effective dates. Use null for missing dates or URLs and unavailable for broken links. Recheck every 90 days and after corrections. Update shared timestamps only after checking all affected links. No automatic availability monitoring runs.

For a confirmed amendment append a snapshot with the same project ID, higher integer version, updated phase events, authority, source and contact key. Retain earlier versions. Use separate projects for independent notices. Maintain English and Marathi text pairs. Extend the jurisdiction validation and official host allowlist before adding other cities. Duplicate versions are rejected.

Run Vitest for src/features/transitNotices. Verify keyboard focus after opening, Marathi search, phase changes, retry and unavailable links. Print after checking a box and verify that the sheet contains no selected ticks or private action-plan fields. Confirm other guide workflows still render normally. No dependency or schema migration is needed.
