# Government Soil-Testing Laboratory Report and Fertilizer-Recommendation Explainer (#3170)

## Included
- Plain-language descriptions for common soil-test fields.
- Value and unit preservation with explicit missing-value / missing-unit warnings.
- Simple mg/kg and ppm mass-fraction notation equivalence helper only.
- Laboratory name, report date and public accreditation / authorization source fields.
- Versioned manual transcription correction history.
- Retest and correction preparation steps.

## Data integrity
No laboratory accreditation registry is connected. Entered source details are not independently certified. The tool does not infer missing units, convert kg/ha values or interpret a result as a diagnosis.

## Agronomic safety
The tool does not generate crop-specific fertilizer dosage recommendations. Use the laboratory's official recommendation and consult the issuing soil-testing laboratory or qualified agriculture officer for clarification.

## Privacy
Report transcriptions are stored in this browser. Do not enter farmer names, phone numbers, Aadhaar numbers or precise farm addresses.

## Navigation
Learn route: `/learn/soil-testing-report-explainer`.

## Test
`npx vitest run src/features/nsoc26-3170-soil-report/soilReportExplainerService.test.js`
