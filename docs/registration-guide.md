# Delayed entry and correction (#6085)

Visit /birth-death-correction or /civil-record-correction and open the registration guide. The worksheet separates searching for an entry, first registration after a delay and correcting an existing entry. The older packet builder remains independent. Its delayed-entry view redirects fee and evidence questions to the guide. Its API and stored records have not changed.

## Editorial checks

- Read sections 13, 15 and 17 in [India Code](https://www.indiacode.nic.in/bitstream/123456789/1682/3/A1969-18.pdf#page=8). Check the [2023 amendment](https://cgat.gov.in/CAT_application/public/research/uploads/652f63b7661a7_NotificationsregardingRegistrationofBirthsandDeathsAct2023.pdf#page=5) against the commencement footnote. Do not equate a calendar year with a fixed day count or assume a national fee.
- Check Kerala’s [registration instructions](https://lsgd.kerala.gov.in/en/civil-registrations/birth-and-death-registration/) and [local registrar schedule](https://lsgd.kerala.gov.in/wp-content/uploads/2025/03/LSGD_RTS.pdf#page=36). Confirm local delegation before using an officer title for a particular case. Do not copy Kerala procedures into another jurisdiction.
- Repository editors verify URLs, dates, authority and wording before merging, on amendment and every 30 days. Keep each scope in model.js bound to its official host. Append sequential versions in sources.js with UTC check time, reviewer role and correction reason. Git preserves authorship and diffs. Unknown publication or effective dates stay null. Mark conflicting instructions conflicting and broken sources unavailable. The guide assesses expiry when opened and withholds stale or superseded guidance. Residents have no public editing endpoint.

## Privacy and testing

The worksheet saves only on explicit request. Checkbox flags, version keys and preset dated actions are scoped to browser account, workflow and event type. Guest storage is shared and unencrypted. Clear each draft before leaving a shared device. Version changes block restoration. Use follow-up dates only. The guide printout includes those dates and source links. No record numbers, event dates, names, medical information or files are required by this worksheet.

Run Vitest on src/features/registrationGuide, src/pages/BirthDeathCorrectionWorkspace.test.jsx, src/components/civilCorrection and src/services/birthDeathCorrectionCaseService.test.js. Tab through both selectors. Switch from a delayed birth to a death correction and check that progress resets. Save, reload, resume and clear. Check a narrow screen, failed load, offline guidance and print preview. Confirm ordinary correction packets retain their existing evidence list.
