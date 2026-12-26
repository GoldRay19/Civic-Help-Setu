# Reassessment by financial year

Open **Compare assessment years and notices** on /property-tax-reassessment-planner. The panel compares two fictional assessments under one selected financial year. It is separate from the existing planner's saved case. Switching body or year clears the examples and checklist. Printing includes the samples and public sources. Avoid real identifiers and use a private printer.

## Scope and provenance

- New Delhi Municipal Council covers only the NDMC area. See [section 63](https://www.ndmc.gov.in/ndmcact/section63.htm) for rateable value. The input is the assessed annual value in whole rupees, not rent, floor area or the total bill. Compare the rate schedule in ST-XIII A of the [2025–26 budget](https://ndmc.gov.in/departments/Departments/Finance/budget-2025-26/Budget%202025-26%20Vol%202.pdf#page=136) and [2026–27 budget](https://ndmc.gov.in/departments/Departments/Finance/budget-2026-27/Budget%202026-27%20Vol%202.pdf#page=151). April–March identifies budget coverage. Separate publication and commencement notices have not been verified.
- The calculation applies marginal percentages to the portions below ₹10 lakh, between ₹10 and ₹20 lakh and above ₹20 lakh. Integer rupees multiplied by the percentage yield paise. There is no estimate for mixed or unknown use, a changed or uncertain ward or an unavailable or stale schedule. No rebate, rounding rule, arrears, penalty or payment credit is inferred.
- [Section 70](https://www.ndmc.gov.in/NDMCAct/section70.htm) addresses assessment lists. [Section 72](https://ndmc.gov.in/ndmcact/section72.htm) addresses proposed amendments. The tool does not convert a month to a fixed number of days.
- Mumbai uses the BMC FAQ and assessment manual linked in archive.js for terminology and special notices. Both year selections provide general procedural guidance only. Without an independently checked annual schedule the comparison subtracts sample notice amounts. Confirm the relevant year, issuing office and current submission channel directly.

## Editorial review

Review the official budgets and notices every 90 days and on amendment. Keep the initial review timestamp unless the referenced document was rechecked. Append a whole record with the same body and year and a higher version. Record the reason and reviewer in Git. Cite each rebate and payment deadline independently with title, detail, official URL, publication and effective dates and a UTC checked timestamp. Use null for unknown dates, unavailable links and unverified rules. Never advance a timestamp merely to clear the warning. Duplicate versions block loading. Verify dates and authority on the actual notice. Add a separate formula and boundary tests before changing the band thresholds or supporting another jurisdiction.

Run Vitest for src/features/reassessmentGuide, PropertyTaxReassessmentPlannerPage and the propertyTaxReassessment service, models and storage suites. Verify keyboard focus on opening, print isolation, switching years, mixed-use warnings and the existing planner's local save. Check the network and storage panels for sample values. No migration or package changes are required.
