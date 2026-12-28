# Government-School Transfer-Certificate and Student-Record Correction Navigator (#3174)

## Pathways
- Transfer / school leaving certificate.
- Duplicate or reissue of an existing certificate.
- Name / spelling correction.
- Date-field correction.
- Migration / board record handoff.

## Authority boundary
The first contact and escalation path can vary by State, school, block / district education office and board. No State- or board-specific rules are preloaded. Users must attach a current official source and confirm the responsible authority before relying on a document list, correction window or fee.

## Privacy
The tool does not collect a child's full name, Aadhaar number, student ID, roll number or original certificate uploads. It stores only a parent-chosen private case label, pathway, authority level, notes and chronology in browser local storage. Do not include identity details in notes or references.

## Navigation
Learn route: `/learn/government-school-record-correction-navigator`.

## Test
`npx vitest run src/features/nsoc26-3174-school-records/schoolRecordsNavigatorService.test.js`
