# Maternity Benefit and Workplace Return-to-Work Journey Planner (#3798)

## Purpose and boundaries

The existing `/maternity-benefit-readiness-planner` route provides a source-linked preparation workspace for workplace maternity processes and public maternity or health schemes. It helps a visitor identify which official route to check, prepare questions, and keep user-entered dates. It does not decide whether a person is covered or eligible, state that a benefit is due, submit an application, contact an employer, or provide legal advice.

Employment protections, employer or public-service rules, ESI processes, and scheme or health-service routes are presented as separate tracks. The employment selector is a planning aid, not a legal classification. State-specific details remain unknown unless a source and a current review support them. Telangana and Odisha require confirmation because the WCD PMMVY page describes separate State scheme arrangements; the older Telangana district page is labelled historical and is not treated as evidence of a currently active scheme.

## Data model

`src/data/maternityBenefitJourneyData.js` contains:

- Broad employment categories used only to select relevant source groups.
- State and Union Territory names used for local context.
- Source records with stable IDs, title, issuing authority, jurisdiction, source type, publication and effective dates when known, source update date when known, canonical URL, last verification date, review interval, and a plain-language limitation.
- Preparation checklist items grouped by employment, public-service, scheme, and informal-worker routes.

Dates not stated by the issuing source are represented as `null` and rendered as “Not stated.” The source records are human-maintained; there is no automated monitoring service. `getSourceFreshness` marks an overdue review, absent date, or explicitly historical record instead of presenting it as current.

## Workflow and privacy

`src/services/maternityBenefitJourneyService.js` selects source groups and produces a State/UT context. It never computes eligibility. The page keeps category choice, dates, notes, checklist ticks, and the draft template in React memory only. It does not use localStorage, sessionStorage, analytics, public URLs, uploads, or server writes for these values. Refreshing or leaving the route clears the page-session data. The user chooses whether to export a plain-text summary or copy an editable employer message; the export carries source provenance and an informational-only statement.

The form does not request pregnancy details, medical history, identity documents, bank information, credentials, or OTPs. A note is optional and the interface warns against entering sensitive details. Users should review any export before sharing it, since text they type is included in their own export.

## Official source records

All records below were checked on **2026-12-24**. The verification date means the official URL and the visible source record were checked on that date; it does not mean a legal reviewer certified every provision as current or that an individual meets a rule.

| Record | Issuer | Source date recorded | Canonical URL |
| --- | --- | --- | --- |
| Maternity Benefit Act, 1961 | Ministry of Labour and Employment | 1961-12-12 | <https://www.labour.gov.in/static/uploads/2025/06/811d51e052c2e98592fcd55ca6f3ca52.pdf> |
| Maternity Benefit (Amendment) Act, 2017 | Ministry of Labour and Employment | Published 2017-03-28; commencement information is in the document | <https://www.labour.gov.in/static/uploads/2025/07/b474f27e24a77e762d68b87bf12a8662.pdf> |
| Employees’ State Insurance Scheme Standard Note | Employees’ State Insurance Corporation | “As on” 2025-01-01 | <https://nta.esic.gov.in/attachments/publicationfile/Standard_Note_on_Employees_State_Insurance_Scheme_as_on_01_01_2025_English_1757940841.pdf> |
| PMMVY scheme information | Ministry of Women and Child Development | Page publication/effective date not stated | <https://www.wcd.gov.in/women/pradhan-mantri-matru-vandana-yojna> |
| Janani Suraksha Yojana information | National Health Mission, Ministry of Health and Family Welfare | Page publication/effective date not stated | <https://www.nhm.gov.in/index1.php?lang=1&level=3&lid=309&sublinkid=841> |
| Central Civil Services (Leave) Rules, 1972 listing | Department of Personnel and Training | The listing says updated as on 2023-10-18 | <https://dopt.gov.in/documents/acts-and-policies/personnel-policy-division-YzM0EjMtQWa> |
| KCR Kit district page (historical) | Hyderabad District Administration, Government of Telangana | Page last updated 2019-04-27; page period ends 2022-07-30 | <https://hyderabad.telangana.gov.in/scheme/kcr-kit/> |

## Maintenance and human review

Before changing a rule description or adding a State pathway, a reviewer should open the primary source, check the issuing authority and jurisdiction, note the source’s publication/effective/update dates, record a new `lastVerifiedAt`, and document any uncertainty in the source record. A source that is old, undated, inaccessible, or in conflict with another official source must remain marked for review. Do not fill gaps using media reports or infer that a scheme or procedure is active.

The DoPT source is limited to the scope stated by DoPT and must not be presented as a rule for all public employees. The ESIC Standard Note is a dated overview, not an individual coverage decision. For State and Union Territory scheme variations, add a pathway only after review of the State/UT’s own official source and any relevant central instruction. Do not add amounts, eligibility rules, deadlines, contacts, document requirements, or outcomes without an official primary source and reviewer confirmation.

## Verification and manual QA

Run the focused suite:

```sh
npx vitest run src/services/maternityBenefitJourneyService.test.js src/pages/MaternityBenefitReadinessWorkspace.test.jsx
```

Manual checks:

1. Use keyboard-only navigation through both selectors, date fields, checklist, editable template, and export/clear controls; confirm visible focus and useful labels.
2. At narrow mobile width and 200% zoom, confirm selectors, source metadata, and actions reflow without horizontal scrolling.
3. With a screen reader, confirm headings, labels, source links, checklist state, validation messages, and status announcements are understandable.
4. Select private employee, possible ESI, public employee, informal worker, and unsure; check the route text and displayed source links remain scoped.
5. Select Telangana and Odisha; confirm the State confirmation warning is visible. Select Telangana and verify its older district page is labelled historical/current status unconfirmed.
6. Enter a few dates and a general note, export, verify source and review dates appear, then clear or refresh the page and confirm the in-memory entries are gone.
7. Confirm no medical, pregnancy, identity, bank, credential, or document-upload field is requested and no values are written to localStorage or sessionStorage.

## Extension notes

Add verified sources to `MATERNITY_SOURCES` with provenance fields and use `EMPLOYMENT_PATHWAY_SUMMARIES` or `getMaternityJourney` for routing. Add a regression test for every new branch, state-specific exception, stale or conflicting source, and sensitive-data behavior. Do not create a public listing from a user-entered note or treat an unreviewed source correction as a verified fact.
