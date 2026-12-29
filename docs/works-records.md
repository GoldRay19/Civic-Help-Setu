# Government works records (#6470)

Open /public-works-tracker and choose Find works records. Select the issuing authority, even when a different body covers the same physical location. The directory covers central works, Kerala PWD Roads in Ernakulam and Maharashtra PWD in Pune. For other bodies confirm the record holder locally. An award may lack measurements, completion or payment details.

## Synthetic example

Choose Ernakulam and compare 100 metres of approved paving with 90 metres reported for the same phase. Expect 10 below the approved quantity. Check whether a revised estimate explains the difference. If a measurement page is missing, adapt the suggested request on the official portal. Changing jurisdiction clears both fields. No personal references, uploads or local storage are needed.

## Source review

Maintainers should check sources.js against each department directory, tender portal and RTI authority list before the 90-day UTC review boundary. Confirm jurisdiction, link, status controls and instructions independently. Update checked only for reviewed entries and split the shared date when reviews differ. Mark inaccessible links unavailable. The directory is curated and does not probe external sites or submit applications.

For new jurisdictions add an area and exact HTTPS hosts in model.js, then matching sources. Test unsupported areas, stale dates, mobile wrapping and keyboard focus. Run npx vitest run src/features/worksRecords src/pages/PublicWorksMilestoneTrackerPage.test.jsx src/services/publicWorksTrackerService.test.js.
