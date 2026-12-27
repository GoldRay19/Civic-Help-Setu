# Municipal Street Vendor Certificate Renewal, Relocation Notice and Appeal Record System

## Purpose and boundaries
A municipal public-information workspace for municipal street vendor certificate renewal, relocation notices and appeal record preparation. It is not an individual certificate register, legal decision system or official appeal filing endpoint. All seed rows are blank prompts, not vendor cases or decisions.

## Files
- `src/components/civic-workbenches/StreetVendorRenewalAppeals.jsx`: searchable records, category filters, pagination, source detail, review lifecycle, local event notes, draft recovery, CSV export and print support.
- `src/components/civic-workbenches/street-vendor-renewal-appeals.css`: responsive and print styles scoped to this feature.
- `src/data/civic-workbenches/street-vendor-renewal-appeals.js`: 84 structured prompts with authority roles, evidence types and risk notes.
- `src/components/civic-workbenches/__tests__/StreetVendorRenewalAppeals.test.jsx`: rendering, filtering and reviewer-role tests.

## Source policy
Confirm the municipal boundary, Town Vending Committee, effective date and issuing authority for each public notice. Keep renewal, fee, survey, relocation, hearing and appeal information distinct. Never infer an individual vendor's certificate status, relocation grounds or appeal outcome.

## Privacy and review
Do not collect vendor names, Aadhaar numbers, phone numbers, bank details or personal case documents. Mark stale, conflicting and superseded notices explicitly. Re-check deadlines and orders against current official publications before sharing.

## Validation
Run the focused tests and repository build. Check keyboard navigation, mobile layout, source URL validation and lifecycle handling before merge.
