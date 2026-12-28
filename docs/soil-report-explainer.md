# Government Soil-Testing Laboratory Report Explainer (#3170)

## Official sources
- Soil Health Card Portal: https://soilhealth.dac.gov.in/
- Official Soil Health Card FAQ: https://soilhealth.dac.gov.in/files/FAQ_Final_English.pdf
- Ministry of Agriculture — 10 years of Soil Health Cards: https://www.pib.gov.in/newsite/erelcontent.aspx?lang=2&reg=48&relid=267668
- Ministry of Agriculture — soil testing laboratories: https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=155036&lang=1&reg=3
- Agriculture department starting point: https://agriwelfare.gov.in/

The Soil Health Card programme describes 12 parameters: N, P, K, S, Zn, Fe, Cu, Mn, B, pH, EC and OC. The issuing laboratory's own report, method and unit remain authoritative.

## Report metadata and laboratory provenance
The page records only the laboratory name, report date, version label and optional public lab-source / authorization reference. A linked public source does not independently certify the laboratory, authorization scope or current operating status. Confirm the lab through the Soil Health Card portal and the relevant State Agriculture Department.

## Parameter explainer
Each parameter has a plain-language field description and nutrient / soil-property group. The guide does not supply deficiency thresholds or independently interpret test results. The value and unit are entered exactly as printed. Missing values or units are highlighted and not guessed.

## Unit conversion
Supported mathematical conversions:
- mg/kg ↔ ppm (same mass-fraction basis).
- mg/kg ↔ g/kg.
- kg/ha ↔ t/ha.
- dS/m ↔ mS/cm.
- % ↔ g/kg.

The converter rejects incompatible dimensions and pH conversion. A mathematical conversion does not reconcile different extraction methods, nutrient bases, sample preparation or agronomic reference ranges.

## OCR correction
The feature accepts pasted OCR / copied table text only. It does not upload or OCR PDF / image files. Parsed rows are flagged for manual review and must be compared with the original report before saving. Unknown parameters and incomplete lines are shown as warnings.

## Report versions
A report may have an original and corrected version. Version entries are user-entered chronology only; the original lab report is not overwritten or modified.

## Retest and correction
The guide routes users to the issuing laboratory, District Agriculture Officer / State Director of Agriculture and possible referral-laboratory review. It does not certify the sample or test. Keep the corrected report and acknowledgement in a private record.

## Agronomic and privacy boundaries
- The tool does not calculate fertilizer dose, diagnose deficiency, recommend crops or replace a qualified agronomist.
- Laboratory recommendations may be copied verbatim from the report but are not independently generated.
- Do not enter farmer names, phone numbers, Aadhaar, account numbers, exact land coordinates, private land identifiers or upload a complete certificate.
- Report metadata and entered values stay in page memory and are not uploaded by this feature.

## Navigation
Explore → Soil Report Explainer, or visit `/learn/soil-report-explainer`.

## Tests
`npx vitest run src/features/nsoc26-3170-soil-report`
