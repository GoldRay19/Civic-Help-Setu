# District Agricultural Seed Distribution Centre and Seasonal Notice Directory

## Purpose
This workspace supports citizens who need to understand district agricultural seed distribution centres, seasonal notices and official availability updates. It is a preparation and source-review aid, not an official government service or a substitute for the responsible authority.

## Workflow
1. Open the tool from the Learn catalogue.
2. Confirm the responsible authority and exact jurisdiction.
3. Review each checklist prompt against the latest official publication.
4. Use the review method to identify what evidence or reference should be retained.
5. Add source details, including an HTTPS URL, reference, publication date and last-checked date.
6. Review the source-quality summary and resolve missing metadata before treating a record as current.
7. Keep unknown information marked as unavailable or unverified.
8. Export the source register or print a checklist for personal reference.

## Data quality rules
- Prefer notices and directories published by the responsible authority.
- Do not invent dates, eligibility rules, service availability, fees or contact details.
- Keep national, state, district and municipal scopes separate.
- Recheck amended, withdrawn or superseded publications.
- Distinguish official source records from user notes and unverified observations.
- Treat missing data as missing; do not turn it into a negative finding.

## Privacy
Draft checklists, source references and notes are saved in browser-local storage. No server submission is performed. Avoid entering personal identifiers, private contact information or confidential records. CSV exports are generated locally and formula-prefix text is escaped.

## Accessibility and maintenance
The page provides labelled inputs, keyboard focus styling, responsive layouts, progress feedback, expandable review guidance, source-quality summaries, empty states and print styles. Update checklist language only after reviewing the public-service process and adding a reliable official source.

## Tests
Run `npx vitest run src/features/districtSeedDistribution/engine.test.js`. The test file is included but was not executed during remote branch creation. Run the full build and lint checks in CI before merging.
