# Social Security Scheme Grievance Ombudsperson Jurisdiction & Order Search (#6237)

Route: `/learn/social-security-grievance-ombudsperson`

Auto-discovered via [social-security-grievance-ombudsperson.js](../src/learn/routes/social-security-grievance-ombudsperson.js) so no shared routing or navigation files (`src/App.jsx`, `Navbar.jsx`, etc.) had to be modified.

## Overview

Provides a searchable, source-linked reference guide to published Indian social security grievance authorities, jurisdiction rules, official notifications/orders, scheme transitions, renamed offices, and a client-memory-only preparation checklist with printable routing summaries.

This tool is **informational only**: it does not predict grievance outcomes, adjudicate disputes, accept complaint submissions, or provide case-specific legal conclusions.

## Source Registry & Provenance

All authoritative records live in `src/features/socialSecurityGrievanceOmbudsperson/data.js`. Every record carries explicit `jurisdiction`, `sourceUrl` (via `sourceId`), `publicationDate`, `effectiveDate`, `lastVerifiedDate`, `version`, and `status`.

| Source ID | Title | Publisher | Status | Last Verified |
| --- | --- | --- | --- | --- |
| `src-epfigms` | EPFiGMS Portal | EPFO, Ministry of Labour & Employment | verified | `2026-12-26` |
| `src-epfo-portal` | EPFO Official Portal & Circulars | EPFO | verified | `2026-12-26` |
| `src-esic-portal` | ESIC Official Portal | ESIC, Ministry of Labour & Employment | verified | `2026-12-26` |
| `src-cpgrams` | CPGRAMS (`pgportal.gov.in`) | DARPG (O.M. `F.No. S-15/21/2021-(PG)-DARPG (e-7085)`) | verified | `2026-12-26` |
| `src-cpengrams` | CPENGRAMS | DoPPW / DARPG | verified | `2026-12-26` |
| `src-eshram-main` | e-Shram Official Portal | Ministry of Labour & Employment | verified | `2026-12-26` |
| `src-eshram-gms-legacy` | Legacy HTTP-only `gms.eshram.gov.in` | Ministry of Labour & Employment | **unavailable** | `2026-08-15` |
| `src-nsap-portal` | NSAP Portal | Dept. of Rural Development, MoRD | verified | `2026-12-26` |
| `src-pfrda-sahayak` | Pension Sahayak Unified Portal | PFRDA | verified | `2026-12-26` |
| `src-pfrda-main` | PFRDA Regulations & Ombudsman | PFRDA | verified | `2026-12-26` |
| `src-npstrust` | NPS Trust Portal | NPS Trust | verified | `2026-12-26` |
| `src-protean-cra` | Protean CRA (formerly NSDL CRA) | Protean eGov Technologies Ltd. | verified | `2026-12-26` |
| `src-pmjay-cgrms` | AB PM-JAY CGRMS | National Health Authority (NHA) | verified | `2026-12-26` |
| `src-rbi-cms` | RBI CMS (RB-IOS, 2021) | Reserve Bank of India | verified | `2026-12-26` |
| `src-egazette-coss` | Gazette Notification `S.O. 5319(E)` | Ministry of Labour & Employment | verified | `2026-12-26` |
| `src-labour-cgit` | CGIT-cum-Labour Courts (`S.O. 1696(E)`) | Ministry of Labour & Employment | verified | `2026-12-26` |
| `src-mh-grievance` | Aaple Sarkar Grievance Portal | Government of Maharashtra | verified | `2026-12-26` |
| `src-up-jansunwai` | Jansunwai (IGRS) | Government of Uttar Pradesh | **stale (>90 days)** | `2026-08-20` |
| `src-tn-mugavari` | Mudhalvarin Mugavari | Government of Tamil Nadu | verified | `2026-12-26` |

## Privacy & Anonymization Policy

- Public order records are restricted strictly to statutory notifications, office memorandums, regulatory schemes, and anonymized public decision summaries.
- `stripPrivateBeneficiaryFields` and `sanitizePublicOrderRecord` automatically remove private beneficiary fields (`beneficiaryName`, `aadhaar`, `pan`, `bankAccount`, `uan`, `ppoNumber`, `pran`, etc.) and redact sensitive patterns (`redactSensitiveText`).
- Chronology checklists and personal notes remain in browser React state memory only; nothing is persisted to `localStorage` or transmitted to a backend.
- Printable routing summaries default to unchecked preparation boxes and automatically redact detected sensitive identifiers.

## Editorial Review & Maintenance Procedures

1. **Verification cadence**: Re-verify official HTTPS URLs, contact details, filing methods, and escalation timelines at least every **90 days** (`CATALOG_METADATA.staleAfterDays`). Records older than 90 days are automatically surfaced with a stale-data warning banner and badge.
2. **Adding or updating a source**:
   - Confirm the host is HTTPS and belongs in `OFFICIAL_HOST_ALLOWLIST`.
   - Use `null` for any unverified date, helpline, email, or address rather than estimating or inventing values.
   - Set `status: 'unavailable'` and document the reason in `availabilityNote` if an official link fails verification.
   - Update `lastVerifiedDate` (`YYYY-MM-DD`) and bump `CATALOG_METADATA.sourceVersion` only after verifying affected entries.
3. **Handling amended orders & supersessions**:
   - Do **not** delete superseded records. Append the amended entry with a higher integer `version`, `status: 'amended'`, `supersedesOrderId` pointing to the prior record, and a clear `amendmentNote`.
   - Mark the prior entry `status: 'superseded'` so historical comparisons remain transparent.
4. **Handling scheme transitions & renamed offices**:
   - Add an entry in `SCHEME_TRANSITIONS` (`scheme-transition`, `renamed-office`, or `escalation-rule-change`).
   - Add legacy aliases to the affected authority's `formerNames` array so searches for old office names still resolve cleanly.
5. **Flagging jurisdiction overlaps**:
   - Whenever administrative grievance channels overlap with statutory adjudication or banking channels (e.g., EPFO dispatch vs RBI bank credit, ESIC CPGRAMS vs EI Court), add an entry to `overlapFlags` with `editorialReviewStatus` so reviewers can verify current rules.
6. **Review accountability**: All updates must go through reviewed Git pull requests citing the authoritative source URL and effective date.

## Verification

Run unit, integration, and route-registry tests plus lint and build:

```bash
npx vitest run src/features/socialSecurityGrievanceOmbudsperson src/learn/LearnRoutes.test.jsx
npx eslint src/features/socialSecurityGrievanceOmbudsperson src/learn/routes/social-security-grievance-ombudsperson.js
npm run lint:security
npm run build
```
