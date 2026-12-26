# Ward heat preparedness

Learn → Heat action plans and cooling facilities (/learn/ward-heat) uses the Learn registry. The existing heatwave dashboard contains synthetic examples and the UP map has a different geographic scope. This directory uses selected official records. It loads a bundled index and never polls for live conditions. Checklist state stays in memory. No geolocation, personal details or health records are needed.

## Editorial procedure

Review each linked document with a second maintainer. Verify the issuing agency, geography, printed date, page, seasonal language, English interpretation and Hindi summary. Review facility entries every seven days and plans every 90 days or immediately after amendments. These are editorial intervals. Check the NDMA link and national checklist sources in Explorer.jsx during each plan review. A review date says when a document was checked, never when a centre opened.

- Delhi records link to successive DDMA documents. Compare the ward survey period on page 75 with the phase on page 53. Keep both citations until clarified.
- Dhenkanal's district plan discusses water kiosks in each municipal ward. Do not generate a list of operating kiosks from it.
- Jammu municipal news item 716 describes a visitor cooling station. Its designation alone cannot establish hours, drinking water, step-free access or present operation.

Add a jurisdiction key in model.js with the exact source host, authority, city and district scope. Keep separate authorities separate even when ward names overlap. In data.js use a stable unique id, region key, ward scope, kind (Plan or Cooling station) and oldest-first history. Append a full snapshot, retaining prior versions. Each needs a title, HTTPS source, checked date, published date, inclusive start and end, state and English/Hindi summary pair. Dates use YYYY-MM-DD in India. Set unknown dates to null. Never derive them from a filename. Mark amendments, conflicts, withdrawals and broken links with amended, conflict, cancelled and unavailable respectively. Include the reason in the summary. Only add facilities with explicit designation and set designated true. Record hours, access and water as sourced text or null. Keep operational claims out of summaries. Only the latest fully dated, fresh, unflagged version can show service details.

## Verification

Run Vitest on src/features/wardHeat and src/learn/LearnRoutes.test.jsx. Check 360px and desktop layouts. Tab through links, select Jammu and an incompatible district, reset to see all records, switch to Hindi and print. Expect a clear empty state, separate Delhi citations, unknown Jammu service details and a checklist with its source. Simulate a rejected loader and retry. No schema migration or additional package is needed.
