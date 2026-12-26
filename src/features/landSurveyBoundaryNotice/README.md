# Land survey notice and objection workspace

This Learn workspace helps residents organize information from government survey or boundary notices, compare map versions, prepare questions, and keep a private chronology. It is an information organizer, not a land-record system, filing service, or legal decision tool.

## User journey and limits

1. Select a state or Union Territory and review the official portal links listed for that jurisdiction.
2. Add one or more notices using the issuer, village or ward, survey reference, parcel reference, and any printed hearing date.
3. Mark missing pages, record available map versions, and add related parties with role-based labels.
4. Prepare a record-request or objection draft checklist and add dated milestones to the local chronology.
5. Review and print or export a neutral summary. Parcel and survey references are always masked in exports; names, locality, issuer details, and private notes are omitted.

The workspace does not determine ownership, title, shares, possession, boundary lines, notice validity, competent authority, or legal rights. It does not state local objection deadlines or submit anything. Users must confirm hearing dates, the receiving office, and the applicable process directly with the office named on the notice.

The initial notice examples are synthetic. They must never be described as real notices, office records, parcel data, or verified cases. User-entered notices are labelled unverified by this workspace.

## Data shape

The current browser workspace uses versioned records with these fields:

- `stateId`: configured state/UT key; unsupported selections use the explicit `other` workflow.
- `recordOrigin`: `synthetic_fixture` or `user_entered`.
- `noticeIssuer`, `villageOrWard`, `rawSurveyRef`, `rawParcelRef`, and `parcelType`: locally entered notice context. Raw references stay in local workspace state.
- `hearingDate`, `hearingStatus`, and `hearingHistory`: user-entered dates/statuses. A confirmation flag means the user recorded that they checked with the office; the app does not verify it.
- `missingPages`, `relatedParties`, and `mapVersions`: preparation records. Map differences are flags for review, never a finding about which version controls.
- `portals`: official public portal links with `issuingAuthority`, `jurisdiction`, `publicationDate`, `effectiveDate`, `lastVerifiedDate`, and `sourceStatus`.
- `chronologyEventsByNotice` and `checkedIdsByNotice`: private user-entered milestones and checklist state.

Dates for source publication or effectiveness are `null` when the official portal page does not state them. `lastVerifiedDate` records a review of the portal link and its described service scope; it does not mean that a user notice, record contents, local procedure, or office response was verified. Do not turn a missing date or a portal listing into an inferred rule.

## Source review and maintenance

Portal links were checked on **2026-12-26**. Sources currently listed include:

- Maharashtra: [Mahabhumi](https://mahabhumi.gov.in/), [Mahabhunakasha](https://mahabhunakasha.mahabhumi.gov.in/27/), and [e-Mojni Version 2](https://emojni2.mahabhumi.gov.in/web/login).
- Karnataka: [Karnataka Land Records](https://landrecords.karnataka.gov.in/) and the [Government district directory](https://igod.gov.in/districts).
- Uttar Pradesh: [UP Bhulekh](https://upbhulekh.gov.in/bhulekh/) and [UP Bhunaksha](https://upbhunaksha.gov.in/).
- Tamil Nadu: [Land e-Services](https://eservices.tn.gov.in/) and the [Government district directory](https://igod.gov.in/districts).
- Rajasthan: [Apna Khata](https://apnakhata.rajasthan.gov.in/) and [Rajasthan BhuNaksha](https://www.bhunaksha.rajasthan.gov.in/).
- Other jurisdictions: the [Department of Land Resources DILRMP page](https://dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa), [Government district directory](https://igod.gov.in/districts), and [National Government Services Portal](https://services.india.gov.in/).

Before changing the catalog, a maintainer should open the official source, confirm the portal still belongs to the stated authority, check what service the link currently describes, and record a new review date. Add publication/effective dates only when the source states them. Keep local procedure and office routing out of the catalog unless a current, directly relevant official source supports the exact claim. If a source is unavailable or ambiguous, mark it unavailable/unverified or remove it until reviewed; do not substitute a search result or third-party directory.

## Privacy and storage

Workspace drafts are stored in the current browser's local storage when available, with an in-memory fallback. Nothing in this feature uploads notices or private notes. “Reset local workspace” clears saved feature data in this browser. Exports are user-triggered and contain masked parcel/survey references, source citations, and neutral preparation details; review the preview before sharing. No document upload is provided.

Do not enter passwords, OTPs, full identity numbers, personal names, or contact details. Pattern-based masking is not guaranteed to catch every identifier. Sharing an export is a user decision and may reveal information that the masking rules do not recognize.

## Checks and manual QA

Run the focused suite:

```sh
npx vitest run src/features/landSurveyBoundaryNotice
```

Manual checks:

- Use keyboard-only navigation across tabs, controls, checkboxes, and export buttons; confirm focus remains visible.
- Test at narrow mobile width and high zoom; confirm cards, source links, and the print summary do not overflow.
- Add multiple notices, a joint parcel, conflicting map versions, a rescheduled hearing, and a notice with missing pages.
- Enter an invalid date and confirm it is not retained as a valid chronology date.
- Select `Other State or Union Territory`; confirm the app does not supply a local office, deadline, or appeal route.
- Open source links and confirm source authority, jurisdiction, and link-review date are visible.
- Print and inspect the result: only the neutral, masked summary should print.
- Export text/JSON and confirm raw parcel/survey references, names, locality, issuer details, and private notes are absent.
- Disable or block local storage and confirm the workspace reports an in-memory fallback and remains usable.
