# Road blackspot budget and outcome monitor

Issue #5830 adds `/learn/road-blackspot-budget-outcome`, linked from Services and the road-safety dashboard. It helps residents read published figures and prepare a local follow-up. It does not file a request, certify a road, or establish that a project caused a change in crashes.

## Sources and scope

- [NHAI Samba Package 5 notice](https://nhai.gov.in/nhai/sites/default/files/2020/RFP_111.pdf#page=4) publishes a historical tender estimate for the Jammu and Kashmir section.
- [NHAI Kerala Package 7 financial bid proforma](https://nhai.gov.in/nhai/sites/default/files/2020/Vol-2-Finacial-Bid_1.pdf#page=1) lists an estimate for the PIU Trivandrum package. Its publication date was not established.
- [MoRTH national snapshot via PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2110971&lang=2&reg=48) reports national highway counts as of the 12 March 2025 release. These counts cannot be attributed to either package.
- [Jharkhand February 2022 road works progress statement](https://www.jharkhand.gov.in/Home/ViewDoc?id=D023DO00623032022113234382#page=67) reports the Koderma blackspot scheme's sanction, financial progress and physical achievement in row 17. The amount columns are in lakh rupees. Financial progress is not treated as independently verified expenditure.

The catalog was checked on 29 December 2026. The historical Koderma statement reports physical progress, which does not establish a road-safety improvement. No current work status or independently verified spending was established. A tender estimate is not a sanction or payment. Coverage is limited to the listed jurisdictions and documents. Confirm later notices with the issuing authority.

## Model and maintenance

`src/features/roadBlackspotBudget/catalog.js` defines projects, jurisdiction-scoped sources and versioned records. Each record references a project and source, has a figure type and date when published, and stores integer rupees or separate aggregate counts. Use a new ID and `supersedes` link for a new version. Keep older versions. Unknown dates are null. Source URLs are HTTPS and restricted to the authority host allowlist. `indexCatalog` rejects malformed or mismatched records, deduplicates IDs, and flags conflicting versions. Conflicting figures are withheld in the interface and exports.

Maintainers should recheck sources at least every 90 days and whenever a correction arrives. Open the primary document, verify the scope, figure type, units, date and jurisdiction, then record the actual check date. Do not infer spending or completion from a tender. Add a new version for changed figures and review links and tests before merging. The interface flags overdue checks. It does not automatically fetch or verify source contents.

## Editorial review and privacy

`/api/road-blackspot-budget-review` uses the existing Firestore and Clerk configuration. Public reads return editorial status only. Reports accept a catalog ID, revision and fixed reason. Admin decisions require a verified role and matching jurisdiction, or `*` scope. Transactions enforce revisions, deduplicate repeated reports and append events in `roadBlackspotBudgetReviews/{id}/events`. Authorized reviewers can inspect a bounded history. A decision does not edit official records. Resolve a confirmed conflict through a reviewed catalog update, preserving the prior version.

Configure `FIREBASE_SERVICE_ACCOUNT` for review storage and `CLERK_SECRET_KEY` for reviewer authentication. Without storage, the catalog remains readable and review actions are unavailable. The shared in-process rate limiter is per instance; production deployments should also apply their edge abuse controls. Review events contain the authenticated editor ID and must remain restricted to backend operators. Apply the deployment's approved retention and deletion policy to records and event subcollections. Public reports accept no free text or files. Preparation checks and dates remain in memory until the page is left or cleared. Downloads require confirmation and contain no identity fields.

## Recovery and verification

If a source is broken or stale, flag it for review and confirm the document directly with its authority. If the review service fails, retry or continue reading the bundled catalog. Schema version 1 requires no migration. For future schema changes, preserve old records, migrate versioned IDs and audit links together, and retain a rollback copy. Revert the catalog change if needed without deleting the audit collection.

Run `npx vitest run src/features/roadBlackspotBudget api/_lib/handlers/road-blackspot-budget-review.test.js` and `npm run build`. Manually check Services and the road dashboard links, narrow-screen layout, keyboard focus, screen-reader status announcements, empty filters, offline recovery, a conflicting report, and download confirmation. Confirm an out-of-jurisdiction reviewer is denied and a missing storage service leaves the catalog readable.
