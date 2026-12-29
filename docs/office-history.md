# District office history (#6468)

Open /jurisdiction-search and choose Explore boundary history. Search matches all words across locality, former district, present district, state and office descriptions. Department and state filters narrow the results. This curated index covers selected offices in Chengalpattu and Palghar. It cannot resolve individual addresses or historical file custody.

## Privacy-safe walkthrough

Imagine an old notice bearing Kancheepuram. Search Kancheepuram and choose Municipal. Expect the Tambaram corporation directory, both November 2019 dates and the Collector fallback. Confirm the ward separately. Switch to Maharashtra and expect no matches. Reset and search Thane Vasai for revenue and subdivision contacts. The explorer keeps search terms in component memory and requires no documents.

## Editorial checks

Maintain sources.js with one district split per record. History dates describe that split only, so different dates prompt review. Keep the original Tamil Nadu Gazette 423 alongside the district formation account. Palghar currently has a district history reference only. Obtain the original order from the Collector for exact legal dates.

Review each government directory and historical source before 90 UTC days elapse. Set checked independently when reviews differ. Mark inaccessible sources unavailable and disputed entries unverified. Keep the district fallback up to date. Add approved HTTPS hosts by state in model.js. Checks reflect editorial review and do not poll government sites.

Run npx vitest run src/features/officeHistory src/pages/JurisdictionSearchWorkspace.test.jsx src/services/jurisdictionSearchService.test.js. Check keyboard focus from search to state to department and test long links at 360px.
