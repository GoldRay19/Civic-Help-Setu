# Municipal building accessibility retrofit tracker (#5623)

Entry point: `/learn/municipal-accessibility-retrofit`, listed automatically on `/learn` by the existing route registry. No API, global navigation, locales, authentication or storage configuration is changed.

## Existing-work inspection and scope

Inspected `src/services/buildingAccessibilityAuditWorkflow.js`, `docs/building-accessibility-audit-workflow.md`, `src/features/buildingAudit/`, `src/services/wardWorksBudgetOutcomeService.js`, the public-building energy-audit record workspace, and the #5808 municipal accessibility guide. Those cover audits, general works, energy savings or preparation checklists. None implements this linked municipal accessibility budget/tender/completion disclosure workflow. A repository search for `5623` returned no implementation before this addition.

Residents can search and compare publications, inspect missing evidence, prepare a structured observation and export a dated source bundle. Maintainers own source ingestion and editorial decisions through repository review. The tracker does not certify accessibility, determine legal rights, measure a site, infer spending from a budget or send a complaint. General explanatory text is platform guidance, not statutory wording.

## Data model and invariants

`catalog.js` contains a small official-publication seed; `model.js` owns schema validation, ingestion, status derivation and exports. Schema version is 1. Unknown fields are rejected to prevent accidental personal records being imported.

| Entity | Fields and relationships |
| --- | --- |
| Jurisdiction | Stable `id`, `country`, `state`, `locality`. Exact IDs match; no substring or geographic proximity routing. |
| Authority | Stable `id`, public `name`, `jurisdictionId`, explicitly reviewed `sourceHosts`. Only HTTPS government/NIC hosts are supported in v1. |
| Facility | Stable `id`, public building/site `name`, authority and jurisdiction references. No staff or visitor details. |
| Work/programme | Stable `id`, `title`, `scope`, authority/jurisdiction and nonempty `facilityIds`. Bundled programmes retain all sites without apportioning amounts. |
| Document | Immutable `id` + positive integer `revision`; work, authority, jurisdiction and site references; `kind`, `title`, factual `summary`, exact `url`, page/table `locator`; nullable publication and effective-period dates; UTC `retrievedAt` and `lastCheckedAt`; `refreshDays`, availability, nullable budget and parent-document reference; editorial review. |
| Budget | Nonnegative safe integer rupees, `currency: INR`, and explicit `basis`: estimate, revised estimate, approved, tender value or reported spend. Basis must match document category. Missing is `null`, never zero. |
| Review | `state`: pending, approved, revise, rejected or retired; `at`, reviewer reference, reason, and conflict/privacy/legal flags. Pending does not impersonate a human decision. |
| Observation | Work ID, allowlisted correction category, date and mandatory unverified label. Separate from documents; session memory only. |

Document categories support announcements, budget estimates, budget approvals, tenders, work orders, progress, completion, published access assessments and official corrections. `parent` links related documents by exact ID and revision. References must remain within a work; cycles are rejected. Access assessments require a completion parent covering the same sites. A partial site completion cannot mark an entire programme complete.

Imports validate types, real calendar dates, timestamp order, effective periods, HTTPS URLs without credentials/nonstandard ports, publisher host allowlists, amounts, site scope and cross-record references. `ingestCatalog(packet, previous, now)` accepts a complete validated packet, preserves old revisions, ignores identical repeated imports and quarantines different content under the same revision. It never changes the original input. Reassigning IDs to another work/authority/category or rewriting existing registry identities is rejected. Registry corrections need an explicit schema migration or a new stable ID, rather than silently rebinding old citations.

`compareVersions` reports before/after values. Separate publications with different amounts for the same work, site scope, period and financial basis create a conflict. Revised estimates and original estimates are not silently treated as conflicting measures. Conflicts must be resolved editorially, not by selecting the larger amount or newest URL.

Aliases of the same source, locator, sites, measure and period under different IDs are rejected; reuse the stable document ID. Older revisions carry a superseded label. An active official correction must reference the affected document revision; that revision is treated as conflicting until a human resolves the issue in a new revision. Resident observations do not have this effect.

## Seed provenance and limitations

Source text was retrieved/checked on 29 December 2026 at 13:54:26 UTC. Every seed record is **pending human editorial review**. There is no claim of human approval. Publication dates not established in the source remain null. Budget reporting periods are not publication dates.

* [NDMC budget 2024–25 volume II](https://ndmc.gov.in/departments/Departments/Finance/budget-2024-25/Final%20Vol.-II%202024-25.pdf#page=92): printed page 580, scheme 20/1, field code 101. The three-building scheme's estimate is 5,000 thousand rupees, stored as ₹5,000,000.
* [NDMC budget 2025–26 volume II](https://ndmc.gov.in/departments/Departments/Finance/budget-2025-26/Budget%202025-26%20Vol%202.pdf#page=109): printed page 593. Scheme 20/1 shows a 2024–25 revised estimate of ₹1,000,000 and 2025–26 estimate of ₹15,800,000; scheme 20/2 shows ₹20,000,000. These are estimates, not separate sanction or completion documents.
* [Delhi e-procurement tender 2026_NDMC_288182_1](https://govtprocurement.delhi.gov.in/nicgep/app?component=%24DirectLink&page=FrontEndViewTender&service=direct&sp=S%2FbkJl1yTpU7rMQwuhnM%2BhQ%3D%3D): published 6 March 2026, reference 83/EE(BM-III)/2025-26. The tender listing gives ₹3,363,118 for three sites, including a garden. It does not establish a contract award. Its listing says document downloads have closed; only the listing is indexed.

The two budget programmes and tender bundle are not joined by name similarity. There are no indexed sanction orders, work orders, completion inspections or official correction documents in this initial coverage. The model and UI support these records when genuinely published and reviewed. A missing indexed document is not an allegation that work was never done. No invented fixtures are served as official records; synthetic completion/conflict examples exist only in tests.

## Editorial ingestion and update process

1. Open the actual official publication. Check publisher, exact jurisdiction, sites, units, reporting column, version and publication/effective dates. A government domain alone does not validate a claim. Record the exact page/table location. Do not ingest a homepage as proof of a specific completion or budget.
2. Use stable IDs. Add a new document revision for every material edit, changed source availability or source recheck, retaining previous revisions. Reset new source transcriptions to pending. Record the reason for the change. For an unchanged repeated packet, call `ingestCatalog`; it must be a no-op.
3. Inspect the page's editorial queue and import conflicts. Flag sensitive material `privacy` immediately; document content is withheld from search, tables, timeline and exports. Use `conflict` for inconsistent sources and `legal` for ambiguity. Do not copy names, signatures, contact details, identity records or images into public summaries.
4. A human maintainer independent of the transcription checks source and scope. In a repository PR, record approve/reject/revise/retire, reviewer reference, UTC review date and a meaningful reason. `reviewRevision` creates the next revision for this decision. Approval is blocked for unavailable/stale sources or unresolved flags. Resolving a flag requires corrected source evidence and a new pending revision with an explanation before independent approval. Never overwrite the old revision.
5. Run the focused tests and lint below, review the diff and merge through the repository's normal maintainer permissions. The browser has no privileged write endpoint or simulated role switch. Git PR review and retained revisions are the audit trail; the displayed queue is read-only.
6. Recheck every 90 days, or sooner on an official correction, changed URL or failed retrieval. Use the actual successful retrieval time; record failed availability checks on a new pending revision. Do not advance timestamps without checking. A scheduled fetcher is not included; maintainers run this process. Public links are not crawled by the client.

This is a public static catalogue. Privacy flags suppress presentation, not access to bundled JavaScript. Never commit private payloads, even with a privacy flag; review sensitive originals outside this public repository and include only redacted public metadata. If private content was published accidentally, remove it and follow the repository's incident procedure rather than relying on a display flag.

`reviewed` means editorially reviewed publication, not present-day accessible building. Stale, unavailable, conflicting, uncertain, historical and future-period flags coexist. A stale/unavailable/conflicted/unreviewed record cannot establish a work's completion. Old-period publications stay visible with historical labels. A newly rejected or retired revision does not fall back to an older approved version. Current statuses are recalculated on tab focus and every minute; export review consent resets when the snapshot refreshes.

## Privacy, corrections and exports

Residents choose a work and a neutral correction category. No text allegations, identities, credentials, attachments, analytics events or storage APIs are collected. Observations are lost on reload and can be cleared. There is no server submission; any future public intake requires a separate authenticated/rate-limited design and privacy review. Official public correction documents enter the official collection only via source review; resident observations never become inspection findings.

JSON bundles include selected works, authority/jurisdiction/site records, all document revisions, citations, source checks, review dates, states, gaps and quarantined conflicts. Observations are excluded unless explicitly selected and always labelled unverified. Privacy-flagged document payloads are replaced by a withheld marker. Observation exports whitelist fields, discarding unrelated attributes. A review checkbox gates download and the supplied print action and resets on filters, selection, observations or snapshot changes. Printing produces the same selected JSON evidence with full URLs. Files are local downloads; users control their retention and any later sharing. There is no automatic official handoff.

## Verification and manual scenarios

Automated commands:

```sh
npx vitest run src/features/municipalAccessibilityRetrofit src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalAccessibilityRetrofit src/learn/routes/municipal-accessibility-retrofit.js
npm run build
git diff --check
```

Unit tests cover schema edge cases, exact jurisdiction/site matching, invalid/missing dates and sources, idempotent ingestion, immutable version conflicts, version comparisons, source updates, financial-basis distinctions, stale states, partial completion, review decisions, combined filters and privacy-preserving export. UI tests cover route integration, keyboard focus, tables, loading/error/retry/empty/offline states, safe correction categories, downloads, selection changes, source flags and version differences. Existing Learn registry tests guard route uniqueness and navigation.

Manual review before release:

| Scenario | Expected result |
| --- | --- |
| Visit route at 360px, 768px and desktop widths | Controls wrap; comparison scrolls in its labelled keyboard-focusable region. |
| Navigate with Tab/Shift+Tab and a screen reader | Named controls, visible focus, table headers/caption, live result count, expandable timelines; no keyboard trap. |
| Open source PDF/portal links | Original official publication, correct table/page and claim; record failures as unavailable. |
| Compare a bundle against a site-only completion | Only the covered sites are reported complete; remaining sites stay unverified. |
| Import the same version twice, then change its amount | No duplicate on repeat; changed immutable content is quarantined and shown conflicting. |
| Advance past refresh interval or disable source access | Stale/unavailable flags; no confirmed completion inferred from that source. |
| Download/print selected works with observations off/on | Same citations/review dates retained; unverified observations included only when opted in. |
| Reload after preparing an observation | Observation disappears; no local/session storage record. |

No database or dependency migration is required. Rollback removes this feature directory and route module; no personal data needs migration or deletion. Automated checks do not substitute for native screen-reader, browser print and live-source review. Runtime is a small local dataset with lazy route loading and no per-search network requests; large bulk catalogues should be paginated before deployment. Initial availability is limited to the explicitly indexed NDMC publications and pending human review.
