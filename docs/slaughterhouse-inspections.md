# Municipal inspection navigator

Open **Browse inspection records** in the existing [municipal inspection directory](/nsoc26-guides/municipal-slaughterhouse-inspection-notice-directory). Search for the facility, municipality or department. Choose a category, read the English or unofficial Hindi summary, and print the selection. Complaint destinations are external. The directory does not submit reports or include private guide notes in its printout.

## Sources and limitations

The archive in src/features/slaughterhouse/records.js stores the original public links. Check the following locators when updating.

- Ghazipur, Delhi, 2021–2023. Use the MCD procurement document for the veterinary department and Annexure R-3 of the operator filing in OA 214/2021 for the committee report and visit comparison. Separate the committee’s statements from the operator’s responses. No current operating permission is inferred.
- Ichalkaranji, Maharashtra, 2023–2025. Use OA 85/2024, printed pages 155–158, the 23 February 2024 visit annexure and the 26 December 2024 MPCB renewal citing the 8 February 2022 consent. Municipal involvement is inspection participation. Ownership is not asserted.
- FSSAI’s May 2020 national checklist, slaughterhouse items 1 and 21, supplies food and veterinary review topics. This is historical guidance. It cannot demonstrate local compliance.

Selected years are editorial windows. A missing year means no indexed visit, regardless of whether any inspection took place. Report, visit, consent, publication and effective dates are distinct. Unknown dates remain explicit. Link health is manually reviewed. No automatic remote probes run.

## Updating

Report broken documents using the public issue links. Include only the source title and problem. Avoid names, allegations, addresses, access details, security arrangements and personal records. Maintainers should verify the original issuer, source link, scope, dates and translations every 90 days and after amendments. Use reviewed Git commits for change attribution. Mark a broken source with broken set to true until replaced. Use null for unavailable publication or effective dates. Timestamp checks in UTC to seconds. Update the shared timestamp only after reviewing every source.

Use stable facility IDs and separate regulator and municipal references. Extend the allowed jurisdictions and source hosts in model.js before adding regions. Keep one stable record ID per finding and increase its version for amendments. Preserve earlier revisions. Give later inspections their own IDs. Review both language summaries for equivalent meaning. Duplicate versions or incorrect scope block loading.

Run Vitest against src/features/slaughterhouse. Test search, Hindi permission history, reset, unreachable records and print preview. Check both small and large screens. Confirm the guide’s own notes do not print with selected references and the surrounding checklist still works. No new dependencies or storage migrations.
