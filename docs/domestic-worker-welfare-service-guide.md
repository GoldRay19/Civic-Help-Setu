# Domestic Worker Registration and State Welfare-Service Access Guide (#3157)

## Included
- State and Union Territory selector covering all States / UTs.
- Source-backed profile fields for registration status, eligibility, renewal, benefits and complaint routes.
- Unknown / incomplete / stale source states.
- Plain-language wage-dispute, workplace-safety and privacy guidance.
- Private browser follow-up chronology.

## Data integrity
No State welfare-board or labour-department dataset is preloaded. Each State remains unknown until a dated official source is entered. A mechanism announced in a circular is not assumed to be operational. No State's rules are extrapolated to another.

## Privacy
No worker identity documents, employer addresses, household details, bank details or private contact details are requested. Follow-up notes are local to the browser and validated against common sensitive identifiers.

## Navigation
Learn route: `/learn/domestic-worker-welfare-service-guide`.

## Test
`npx vitest run src/features/nsoc26-3157-domestic-worker/domesticWorkerWelfareService.test.js`
