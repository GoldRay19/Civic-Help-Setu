# State Industrial Training Apprenticeship Placement Quality and Employer Compliance Explorer

## Purpose and boundaries
A source-first explorer for industrial training apprenticeship placement quality and employer compliance. It does not rank individual trainees, certify employer compliance or determine stipend entitlement. All seeded rows are blank prompts, not real placements or findings.

## Files
- `src/components/civic-workbenches/ApprenticeshipPlacementCompliance.jsx`: searchable and filterable explorer, source detail, review lifecycle, local event notes, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/apprenticeship-placement-compliance.css`: responsive and print styles scoped to this feature.
- `src/data/civic-workbenches/apprenticeship-placement-compliance.js`: 84 prompts with evidence types, review questions and risk boundaries.
- `src/components/civic-workbenches/__tests__/ApprenticeshipPlacementCompliance.test.jsx`: rendering, search and role-gating tests.

## Evidence rules
Keep programme eligibility, employer establishment details, training agreements, stipend notifications, training outcomes and inspection findings separate. Attach the exact public source, jurisdiction, reporting period, publication date and last-verified date. Do not infer a violation or placement quality from missing information.

## Privacy
Do not store trainee names, contact details, bank information, attendance records, personal complaints or employer-confidential records. Use aggregate public disclosures and official process links only.

## Maintenance
Re-check apprenticeship programme pages, stipend notifications, employer disclosures and compliance notices after official updates. Mark conflicting or withdrawn records explicitly. Run focused tests and repository build before merge.
