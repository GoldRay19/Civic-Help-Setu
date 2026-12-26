# Tender deadline monitor (#6145)

Open Learn → Public Procurement Tender Clarification & Bid Amendment History Viewer
at `/learn/tender-clarification-amendment-history`. Choose **Compare published deadlines**.
The read-only archive loads separately from the examples and local watchlist.
It does not poll the portal, send alerts or accept bids.

## Sources and interpretation

The [New Mangalore Port Authority directory](https://newmangaloreport.gov.in/index.php/tenders)
is the next place to check for amendments. The archive transcribes the first page of
[Berth 12 notice 1](https://newmangaloreport.gov.in/sites/default/files/2025-10/Corrigendum%201.pdf),
[notice 2](https://newmangaloreport.gov.in/sites/default/files/2025-10/Corrigendum%202.pdf)
and [Berth 10 notice 1](https://newmangaloreport.gov.in/sites/default/files/2025-11/Corrigendum26112025%20%281%29.pdf).

Use the signed notice date, never the file name or PDF metadata. Times are printed
wall-clock values without a confirmed time zone. Previous deadlines come from
corrigenda. The Berth 10 document number overlaps a different enquiry and the
notice follows the previous deadline. Keep the conflict visible and confirm
with the issuer. Never infer that these historical dates are still open.

## Maintenance

1. Review the notice body against the authority directory. For a new authority add
   an explicit scope, jurisdiction, HTTPS origin and official directory in
   deadlineModel.js. Do not generalise from an agency to a state or country.
2. Append versions in deadlineSources.js. Preserve reference, subject and enquiry
   date within a scope. Record the positive version number, issue date, PDF URL,
   UTC verification timestamp, status and reviewer explanation. Use YYYY-MM-DD
   and YYYY-MM-DD HH:mm. Leave unknown times null. Preserve every earlier version.
3. Only maintainers with repository write access publish through reviewed Git
   changes. Include the reason and source in the PR. Git records author, date
   and diffs. Check duplicate URLs, sequence gaps, date continuity and unresolved
   conflicts. Mark unreachable notices unavailable and uncertain ones unverified.
   Recheck on changes and before the shared 90-day freshness threshold.
4. Run Vitest for the feature folder. Tab through selection, checks, save and
   restore. Switching tenders must isolate progress. Print preview should contain
   only the chosen history, citations and unofficial checklist. Test offline and
   storage disabled. No browser action updates the public data.

The optional tab draft stores only checked indices under a tender and version
key. Clear checks removes it. New verification timestamps invalidate recovery.
No backend migration or new dependency is required. Revert the feature commit
to remove the panel.
