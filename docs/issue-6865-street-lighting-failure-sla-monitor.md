# Street lighting failure mapping and ward repair SLA monitor

Issue #6885 extends the existing #6865 support topic. Open [the Learn monitor](/learn/street-lighting-ward-sla) or select the street lighting topic in `/international-support`. Both render the same workflow.

## Resident workflow

1. Confirm the authority responsible for the light using the public asset record. Select the matching area, public ward or zone code, approximate cell and fault. The nine cells form a schematic, not a geographic survey. Other areas can use the national programme guidance to identify the local owner.
2. Record dated events in Indian Standard Time. For a complaint acknowledgement use the registration time shown on the receipt. Record inspections and reported repairs only when an official response supports them. A personal observation of a working light remains separate.
3. Review the ward map and event history. Add another cell to compare observations within the same ward. Changing the ward or authority clears the saved cells. Changing a cell or fault clears its current events.
4. Download the private preparation plan if useful. Keep the actual receipt and evidence securely. Follow the linked authority's reporting or review channel yourself.

Keep away from damaged poles and exposed wires. For immediate danger contact local emergency services. The monitor cannot dispatch crews, certify a repair, determine liability or submit a complaint.

## Sources and service targets

The catalogue in `src/features/streetLightingWardSla/catalog.js` records the issuing authority, applicable area, source version and verification date.

| Area | Published guidance |
| --- | --- |
| Mumbai | [BMC street light FAQ](https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=160) gives 24 hours for street light pole repairs after complaint. [Complaint registration](https://dm.mcgm.gov.in/central-complaint-registration-system) lists 1916. Confirm the current ward electrical arrangement. |
| Chennai | [GCC release 800](https://chennaicorporation.gov.in/news/news_20261214_2.pdf#page=2) describes a specific inspection instruction and reporting through 1913 or Namma Chennai. [GCC grievance portal](https://erp.chennaicorporation.gov.in/pgr/) provides status checks. The instruction does not establish a standing repair SLA. |
| Kuzhuppilly | [Panchayat grievance guidance](https://kuzhuppillypanchayat.lsgkerala.gov.in/en/node/55) describes K-SMART and ward members. No standing target is indexed. |
| Delhi | [Power Department citizen charter](https://power.delhi.gov.in/power/citizen-charter) lists 72 hours for licensee-maintained streetlights. Confirm that the licensee maintains the asset and ask about the consumer grievance forum and Ombudsman process. |
| National | [Ministry of Power reply](https://www.powermin.gov.in/static/uploads/2025/08/fe2f59534e1fb05c31fc23e8afd67836.pdf#page=15) describes programme agreements with local bodies. Identify the asset owner before reporting. |

The monitor compares the latest acknowledgement with the published target for a single failed light in Mumbai or Delhi. Other faults and areas have no indexed standing target. The calculation uses elapsed hours from the entered registration time. It does not establish a legal deadline or a right to compensation. A later acknowledgement starts a new comparison. A reported repair or observed working light changes the displayed status. Confirm the outcome with the authority.

## Data flow and privacy

The application loads a bundled public source catalogue. The ward code, approximate cell, fault and event choices remain in React memory. No case details are sent to a server or saved in browser storage. The workflow accepts no files, exact coordinates, contact details or free-text allegations. The downloaded text file contains the selected records and source citations. Manage or delete that file separately.

A loaded guide remains usable offline. Opening an official link requires connectivity. The application does not check external service availability in real time.

## Source maintenance and corrections

Recheck the issuing authority, geographic scope, version, current procedure and target against the original publication. Update the verification date only after checking the source. The guide flags reviews older than 90 days and suppresses target comparisons for incomplete, conflicting or unavailable records. This review interval is an editorial choice.

Update the trusted host list in `monitor.js` when adding a source. Add tests for its jurisdiction and target applicability. Use the [Incorrect Information Report](https://github.com/GoldRay19/Civic-Help-Setu/issues/new?template=incorrect_information.md) for a broken link or incorrect guidance. Include the public source and area. Omit personal details and complaint references because the issue is public.

## Verification

Run the focused tests and build.

```sh
npx vitest run src/features/streetLightingWardSla src/data/international-support/issue-6865-street-lighting-failure-sla-monitor.test.jsx src/pages/InternationalSupportHub.test.jsx src/learn/LearnRoutes.test.jsx
npx eslint src/features/streetLightingWardSla src/learn/routes/street-lighting-ward-sla.js src/data/international-support/issue-6865-street-lighting-failure-sla-monitor.js
npm run build
```

Tests cover source freshness, jurisdiction targets, date validation, multiple cells, event evidence, loading and retry, offline use, privacy and route discovery.
