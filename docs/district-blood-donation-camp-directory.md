# District Blood Donation Camp Schedule and Eligibility Information Directory

## Purpose
This workspace supports citizens who need to understand district blood donation camp schedules and source-verified donor eligibility information. It is a preparation and source-review aid, not an official government service or a substitute for the responsible authority.

## Workflow
1. Open the tool from the Learn catalogue.
2. Confirm the responsible authority and exact jurisdiction.
3. Review each checklist prompt against the latest official publication.
4. Add source details, including an HTTPS URL, reference, publication date and last-checked date.
5. Keep unknown information marked as unavailable or unverified.
6. Export the source register or print a checklist for personal reference.

## Data quality rules
- Prefer notices and directories published by the responsible authority.
- Do not invent dates, eligibility rules, service availability, fees or contact details.
- Keep national, state, district and municipal scopes separate.
- Recheck amended, withdrawn or superseded publications.
- Distinguish official source records from user notes and unverified observations.

## Privacy
Draft checklists, source references and notes are saved in browser-local storage. No server submission is performed. Avoid entering personal identifiers, private contact information, medical records, student records or confidential documents. CSV exports are generated locally and formula-prefix text is escaped.

## Accessibility and maintenance
The page provides labelled inputs, keyboard focus styling, responsive layouts, progress feedback, empty states and print styles. Update checklist language only after reviewing the public-service process and adding a reliable official source.

## Tests
Run `npx vitest run src/features/districtBloodDonationCamp/engine.test.js`. The test file is included but was not executed during remote branch creation. Run the full build and lint checks in CI before merging.
