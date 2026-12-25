# Issue #3797: Unorganised Worker Welfare Registration and Benefit Gap Analyzer

## Purpose and boundaries

This page helps a person select a broad work category and State/UT, identify missing information, and open official sources. It does not decide eligibility, assert that a benefit exists, estimate amounts or deadlines, enroll anyone, or submit a request. Central e-Shram registration and State/UT board or welfare enrolment are presented as distinct routes. A move between States/UTs is not described as portability.

The sector links point to separate application journeys in Civic Help Setu. They do not certify the facts on those pages; users should verify material steps against current official sources.

## Data model and versioning

`src/data/unorganisedWorkerWelfareJourneyData.js` exports:

- `OFFICIAL_SOURCES`: issuing authority, jurisdiction, canonical URL, publication/effective dates when stated, last verification date, status, dataset version, and a short description.
- `STATE_UTS`: all States/UTs with independent source/status/version fields. In version `3797.2026-12-24.1`, each State/UT route is explicitly `unverified` and has no source URL. This is a coverage gap, not a claim that a jurisdiction has no board or process.
- `WORKER_CATEGORIES`, `EVIDENCE_CATEGORIES`, and `WORKFLOW_STAGES`: broad routing and preparation metadata; evidence categories are prompts, not mandatory document rules.

Update the version and `REVIEWED_AT` when reviewing source records. Add a State/UT source only after confirming it is an official, directly relevant source; preserve publication/effective dates only when the source supplies them. Keep prior versions in source control and record the change in the PR. `getSourceFreshness` labels records older than 180 days as stale; this threshold is a maintenance warning, not a legal validity rule.

## Sources reviewed

Reviewed 2026-12-24:

- Ministry of Labour and Employment, [e-Shram objectives](https://eshram.gov.in/e-shram-objectives)
- Ministry of Labour and Employment, [e-Shram FAQs](https://eshram.gov.in/faqs)
- Ministry of Labour and Employment, [e-Shram portal](https://eshram.gov.in/)
- Ministry of Labour and Employment, [e-Shram grievance management system](https://gms.eshram.gov.in/)
- Ministry of Labour and Employment, [offerings](https://www.labour.gov.in/offerings)
- Official [Common Service Centre locator](https://findmycsc.nic.in/csc)

The source pages reviewed do not provide a reliable publication/effective date for every displayed page, so the UI says “Not stated on the source page reviewed” instead of creating one. The State/UT welfare routes have not yet been source-verified and remain marked unverified.

## Privacy and storage

Selections and checklist checks live only in React page state. The page has no identity-number, account, medical, employer narrative, or document-upload fields; it writes no selections to local storage, URLs, analytics, or application logs. The optional text export includes only broad selections, checklist checkboxes, a preparation disclaimer, and public source links. It is created only after the user presses Download and is not sent to a service.

## Maintenance ownership and review

The Civic Help Setu maintainers own the source review. Review the central sources at least every six months and sooner after a portal or rule-change notice. A State/UT route must remain unverified until a reviewer records a matching official source and date. Broken, redirected, contradictory, or stale links should be recorded in a follow-up issue/PR; do not silently substitute a third-party source.

## Manual QA

1. Open `/unorganised-worker-welfare` and use only the keyboard to move through each select, checkbox, external link, and export button. Check visible focus and sensible screen-reader labels.
2. Try every broad occupation, all State/UT options, and a prior/destination State change. Confirm that migration shows no portability claim and that State/UT routes remain visibly unverified.
3. Confirm a related sector link is offered for street vending, domestic work, platform/gig work, and construction work.
4. Change language to Hindi, Bengali, and Tamil. Confirm interface labels change and source titles/official URLs remain intact; English fallback is intentional where no reviewed translation exists.
5. Export a summary and inspect it for absence of identifiers, notes, document contents, or hidden state. Confirm no request is sent.
6. Check a narrow mobile viewport, 200% zoom, and high-contrast mode. The form should reflow without horizontal scrolling and controls remain usable.
7. Disconnect the network after page load. The page should retain its static guide and existing source links; external authority sites will naturally require connectivity.

## Limitations

This release does not contain a verified State/UT board directory, scheme matching, rule conflict adjudication, saved/resumed account workflow, or personalized benefit comparison. It intentionally identifies those gaps rather than inferring rules.
