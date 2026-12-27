# Water verification directory (#6116)

Open /water-tanker and choose Open water directory. The entry extends the existing tracker. It does not query registrations, test a sample, certify safety or transmit complaints.

## Sources and boundaries

- For existing public wells in Goa, compare the [area FAQ](https://goawrd.gov.in/mr/faq/i-have-got-existing-well-and-i-want-register-said-well-government-what-should-i-do) with the [registration service](https://goawrd.gov.in/services/registration-of-well). Form I for registration and Form I & XIV land records serve different purposes. Confirm applicability with the responsible office before acting. The service page gives an update date, not an original publication date.
- The [national laboratory search](https://www.ejalshakti.gov.in/WQMIS/Main/location_lab) supports location lookup. Verify acceptance and test coverage with the laboratory.
- [Delhi Jal Board Summer Action Plan 2026](https://delhijalboard.delhi.gov.in/sites/default/files/inline-files/sap_2026.pdf#page=7) covers board complaints. The file title dates the draft or final document, without establishing channel validity for another season. Never reuse these numbers outside the board's service.

## Maintenance and privacy

Directory editors should check the links and wording before each season, on corrections and at least every 30 days. Use a repository review for public changes. Keep the stable record ID, append a consecutive version with UTC check time, reviewer role and change reason, and retain previous versions. Git tracks contributors and diffs. Null publication or effective dates display as incomplete. Never use a retrieval date as publication. Mark broken sources unavailable, disagreements conflicting and unchecked records unverified. The directory checks freshness on opening and suppresses outdated summaries. Editorial tips are separate from official summaries.

Each scope accepts one version chain. Add scopes and HTTPS host mappings in model.js, update the service checklist and add records in sources.js. Check district boundaries before extending coverage. Only explicit Save writes predefined checks, actions, dates and version keys to browser storage per service. Changed versions invalidate recovery. Clear draft removes that service's copy. Anyone using the same browser can see saved data. Review printouts before sharing.

Run Vitest for src/features/waterDirectory, WaterTankerTracker, waterTankerService and waterTankerContract. Tab through the directory on a narrow screen, switch services and confirm the Delhi numbers appear only under tanker complaints. Save and restore an event, print with source URLs and clear. Test offline before and after opening, then reconnect and retry.
