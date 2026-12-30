# Dairy cooperative membership and milk payment grievances

Find the guide in Learn at `/learn/dairy-cooperative-grievance-guide`. Select the state where the society is registered and choose the issue. The checklist and optional scheduled payment date stay in memory and clear when either selection changes. The guide accepts no documents or personal identifiers and submits no complaints.

## Scope and sources

- The National Dairy Development Board’s [procurement manual](https://www.nddb.coop/sites/default/files/NDDB-Procurement-Manual.pdf#page=60), [records section](https://www.nddb.coop/sites/default/files/NDDB-Procurement-Manual.pdf#page=134) and [collection guidance](https://beta.nddb.coop/wp-content/uploads/2025/11/Manual_Component_A_Strengthening_Milk_Procurement_Infrastructure.pdf#page=24) inform the records checklists. Check the actual society bylaws, shift rules, rate notices and settlement schedule. A supplier code alone cannot settle a membership question.
- In Kerala, [Milma](https://milma.com/) describes its regional unions. The [Dairy Development Department directory](https://www.dairydevelopment.kerala.gov.in/Eng/index.php/institutions/district-wise-offices) lists local and district offices. The [Kerala CMO help page](https://www.cmo.kerala.gov.in/help-en.php) explains how to submit and track a public grievance.
- In Tamil Nadu, [Perambalur](https://perambalur.nic.in/district-cooperative-milk-producers-union-ltd-aavin/) illustrates Aavin procurement and [Ariyalur](https://ariyalur.nic.in/milk-and-dairy-development/) describes the dairy administration. Use the office for the society’s district. The [CM Helpline FAQ](https://cmhelpline.tnega.org/portal/en/kb/articles/tamil-nadu-cm-helpline-faqs) explains filing and tracking.
- Other jurisdictions receive general preparation steps. Confirm affiliation and the competent authority locally. State grievance portals cover government service concerns. Check separate dispute procedures and filing limits with the responsible office.

The delayed-payment check compares a user-supplied scheduled date with the calendar date in India. It cannot confirm a transfer, calculate an entitlement or set a legal deadline. Sample retention and retesting depend on local procedure.

## Maintenance

Feature maintainers should check the issuing authority, scope, portal and tracking instructions for each link in `src/features/dairyCooperative/guideData.js`. The initial source review was on 2026-12-30. Record subsequent checks per source. The shared cooperative navigator flags reviews older than 180 days. Untrusted links and invalid or future verification dates are withheld. This is a manual review process with no live link monitoring.

Run `npx vitest run src/features/dairyCooperative src/learn/LearnRoutes.test.jsx` after updates. Verify that switching state clears the date, checklist and earlier state’s links.
