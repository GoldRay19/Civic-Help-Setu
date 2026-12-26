# Street Food Vendor Hygiene Training and Municipal Support Directory

> Civic Help Setu is an independent civic-information platform. This directory helps street food vendors and residents understand published processes and organize personal preparation checklists. It is **not** a government authority, does **not** determine legal eligibility, and does **not** guarantee approvals, training seats, or live water/facility availability.

## Routes & Discoverability
- Primary route: `/street-vendor-hygiene-directory`
- Aliases: `/vendor-hygiene-training`, `/street-food-municipal-support`
- Linked from `Services.jsx`, `Navbar.jsx` (Explore & sidebar), and registered in `RouteMetadata.jsx` and `src/utils/diagnostics.js`.

## Differentiation from Existing Pages (No Duplication)
| Existing Route | Capability |
| --- | --- |
| `/street-vendor-certificate` | Certificate of Vending (CoV) application & zone overview |
| `/street-vendor-certificate-renewal-survey` | Local TVC survey & certificate renewal checklist |
| `/street-vendor-workspace` | Section 3(3) eviction immunity, seizure reconciliation & TVC appeals |
| `/food-safety-workspace` | Consumer-facing FSSAI adulteration dispute & penalty calculator |
| `/street-vendor-hygiene-directory` **(New)** | Verified hygiene training (FoSTaC), licensing desk routing, potable-water/sanitation standards, source provenance/amendment history, duplicate/stale review workflow & guided vendor checklist |

## Architecture & Modules
- Data catalog: `src/data/streetFoodHygieneData.js`
- Core logic & governance engine: `src/services/streetFoodHygieneService.js`
- Consent-gated storage: `src/services/streetFoodHygieneStorage.js` (`chs_street_food_hygiene_v1`)
- UI workspace & styles: `src/pages/StreetFoodHygieneDirectoryPage.jsx`, `src/pages/StreetFoodHygieneDirectoryPage.css`
- Locales: `src/locales/{en,hi,bn,ta}.json`
- Permissions: `streetFoodHygiene.review` and `streetFoodHygiene.audit` in `src/services/accessControl.js` (admin-only)

## Data Model & Source Provenance
Every record tracks:
- `issuingAuthority`
- `jurisdictionLevel`: `national` | `state` | `district` | `municipal` | `agency` (always kept separate)
- `jurisdictionName`, `state`, `district`, `municipality`
- `sourceUrl` (validated `http(s)` only)
- `publicationDate`, `effectiveDate` (displayed as `Not stated` when absent)
- `lastVerifiedAt` and `freshnessDaysThreshold` (auto-flagged stale when expired)
- `verificationStatus`: `verified` | `unverified` | `stale` | `conflicting` | `incomplete` | `unavailable` | `superseded`
- `contentType`: `official_source` vs `general_guidance`
- `sourceVersion`, `amendmentHistory[]`, `reviewFlags[]`, `reviewerNotes`

Unknown live schedules, fees, deadlines, phone numbers, email addresses, or tap statuses are never fabricated.

## Privacy & Personal Data Minimization
- Never requests passwords, OTPs, full Aadhaar/PAN numbers, bank credentials, phone numbers, or emails.
- Runtime regex checks block prohibited values in public record submissions, user notes, and draft writes (`chs_street_food_hygiene_v1`).
- User-entered notes are always labelled `USER-ENTERED NOTE — NOT OFFICIAL STATUS`.
- Local storage requires explicit user consent, isolates drafts by account scope, supports immediate clear, and purges stored data on consent withdrawal.

## Governance, Validation & Audit Trail
- `validateDirectoryRecord()` checks required fields, URL safety, date formats, and PII absence.
- `detectDuplicates()` checks exact normalized titles, same URL + jurisdiction, and high title similarity.
- `createStreetFoodHygieneGovernanceEngine()` enforces `accessControl.js` permissions (`streetFoodHygiene.review`, `streetFoodHygiene.audit`) and maintains an append-only, hash-chained change log verifiable with `verifyAuditChain()`.
- Note on client-side limits: browser-local role checks protect against accidental misuse in the UI/service layer; production shared registries require server-side / Firestore authorization rules.

## Verification Commands
```bash
npx vitest run src/services/streetFoodHygieneService.test.js src/services/streetFoodHygieneStorage.test.js src/pages/StreetFoodHygieneDirectoryPage.test.jsx tests/street-food-hygiene-regression.test.jsx src/services/accessControl.test.js src/services/sensitiveStorageGuardService.test.js src/utils/diagnostics.test.js
npm run lint:security
npx eslint src/data/streetFoodHygieneData.js src/services/streetFoodHygieneService.js src/services/streetFoodHygieneStorage.js src/pages/StreetFoodHygieneDirectoryPage.jsx
npm run build
```

## Sources Referenced (Top-Level Official Portals)
- https://fostac.fssai.gov.in/ — FSSAI FoSTaC hygiene training portal
- https://foscos.fssai.gov.in/ — FSSAI FoSCoS licensing/registration portal
- https://eatrightindia.gov.in/ — FSSAI Eat Right India / Clean Street Food Hub
- https://fssai.gov.in/ — FSSAI main portal (State Commissionerate lookup)
- https://www.indiacode.nic.in/ — Street Vendors Act, 2014 repository
- https://sbmurban.org/ — Swachh Bharat Mission — Urban
- https://pmsvanidhi.mohua.gov.in/ — PM SVANidhi (listed strictly to distinguish from hygiene licensing)
- https://www.bis.gov.in/ — Bureau of Indian Standards (IS 10500 drinking-water standard reference)
