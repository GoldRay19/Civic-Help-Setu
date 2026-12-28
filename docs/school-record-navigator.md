# Government-School Transfer Certificate and Student-Record Correction Navigator (#3174)

## Separate process pathways
The feature distinguishes:
1. First issue of a Transfer Certificate (TC).
2. Duplicate TC where the original is lost or damaged.
3. Correction in school-held admission / student records.
4. Correction in a board-issued certificate / marksheet.

A correction that aligns an entry with the source school record is different from a substantive change to the underlying particulars. The school and board must classify the request under their current rules.

## Authority roles
- School Head / Principal and records office: first point for school-issued TCs and school-held records.
- Block Education Officer / equivalent block office: government-school escalation where the State / UT administrative structure assigns the matter there.
- District Education Officer / district office: district-level escalation and record custody questions.
- Examination board: correction to a board-issued certificate under its current bye-laws and notifications.
- State / UT education department / board: state-specific forms, proof, fees, time limits and grievance routes.

## Official sources
- CBSE admission and transfer procedure: https://www.cbse.gov.in/cbsenew/admission.html
- CBSE demographic correction process notification, 2 September 2025: https://www.cbse.gov.in/CBSENew/documents/Streamlining_Process_Corrections_Demographic_02092025.pdf
- CBSE certification / correction provisions: https://www.cbse.gov.in/examin~1/certification1.htm
- CBSE 2018 examination bye-law notification: https://www.cbse.gov.in/CBSENew/bylawspdf/NOTIFICATION%2001-02-2018.pdf
- Ministry of Education: https://www.education.gov.in/
- UDISE+: https://udiseplus.gov.in/

CBSE provisions are board-specific and subject to current amendments. State-board rules are not assumed to be uniform. The feature does not publish a universal fee, evidence list or correction deadline.

## Evidence preparation
The guide lists examples of records a school / board may ask to inspect, such as the original admission form, admission-and-withdrawal register extract, previous school TC, board application and public supporting document where required. It does not request uploads. Original documents and child-specific data must be submitted only through the official school / board process when required.

## Parent-held application and chronology
The application draft stores authority type, pathway, jurisdiction and a non-identifying description only. The chronology stores date, office, event, outcome and optional short note. It rejects common child identity, DOB, Aadhaar, student / admission / roll number and personal contact details. Entries remain in page memory and can be exported as a plain-text chronology.

## Privacy
- No child name, date of birth, photograph, Aadhaar, student ID or certificate image is requested.
- No original certificate or supporting document upload is available.
- Do not publish student records or private school correspondence.
- Keep the chronology in the parent / guardian's private records.

## Navigation
Explore → School Record Navigator, or visit `/learn/school-record-navigator`.

## Tests
`npx vitest run src/features/nsoc26-3174-school-records`
