# Child Care Institution Recognition, Inspection & Public Safeguarding Disclosure Portal (`#6462`)

## Overview
- **Issue**: `#6462` — `[NSOC26][level3][feature] Child Care Institution Recognition, Inspection and Public Safeguarding Disclosure Portal`
- **Route**: `/learn/child-care-institution-safeguarding-portal` (auto-discovered via [`src/learn/routes/child-care-institution-safeguarding-portal.js`](../src/learn/routes/child-care-institution-safeguarding-portal.js); zero edits to shared routing, navigation, or locale files)
- **Feature Module**: [`src/features/childCareInstitutionPortal/`](../src/features/childCareInstitutionPortal/)
- **Schema Version**: `1.0.0`

## Scope, Non-Submission & Non-Rating Guarantees
- Provides a plain-language public directory guide showing how **Recognition (Form 28 / Section 41)**, **Quarterly Inspection (Form 46 / Section 54)**, and **Corrective Action Disclosures** are distinct stages — one never implies another.
- Does **not** submit applications, file complaints, or perform live eligibility/status verification with any government portal.
- Does **not** assign unsupported ratings, star grades, safety scores, or comparative rankings to any institution.
- Flags **stale (>180 days)**, **review-due (121–180 days)**, **unavailable**, and **conflicting** disclosures visibly without guessing or auto-resolving discrepancies.

## Child Privacy & Safeguarding (JJ Act, 2015 — Section 74)
- **Zero child or resident PII**: no names, ages, photographs, schools, case numbers, or personal identifiers appear anywhere in the catalog or exports.
- **Automatic text redaction** (`privacy.js`): masks Aadhaar numbers, PANs, IFSC codes, emails, Indian phone numbers, honorific-prefixed names, long numeric IDs, and labeled identities (`Child:`, `Resident:`, `Minor:`, `Survivor:`, `Victim:`, `Ward:`, `Complainant:`).
- **Masked reference validation**: local follow-up reference IDs reject spaces, raw contact details, sensitive tokens, and 6+ contiguous digits (encourages masked IDs like `REF-MH-2026-XX12`).
- **On-device storage only**: optional follow-up notes are saved strictly in browser `localStorage` (`chs_cci_safeguarding_portal_v1`) with corrupt-payload recovery and SSR/private-mode memory fallback, marked `officiallyConfirmed: false`.
- **Safe exports**: JSON export recursively strips forbidden PII/rating keys and blocks export if any remain; CSV export neutralizes formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Official Government Sources
All statutory citations, forms, and helpline routes link directly to HTTPS `.gov.in` / `.nic.in` sources with jurisdiction, publication date, and last-verified date:
- **JJ Act, 2015** (`indiacode.nic.in`): Sections 41 (registration), 42 (penalty), 54 (quarterly inspection committee), 74 (identity confidentiality).
- **POCSO Act, 2012** (`indiacode.nic.in`): mandatory reporting and child confidentiality.
- **MWCD & Mission Vatsalya** (`wcd.gov.in`, `missionvatsalya.wcd.gov.in`): JJ Model Rules 2016/2022 (`Form 27`, `Form 28`, `Form 46`) and Childline `1098`.
- **NCPCR & eBaalNidan** (`ncpcr.gov.in`, `ncpcr.gov.in/ebaalnidan/`): statutory monitoring and online child-rights grievance portal.
- **CARA** (`cara.wcd.gov.in`): Specialised Adoption Agency (SAA) oversight.
- **CPGRAMS** (`pgportal.gov.in`): public grievance redressal.
- **State WCD / Social Welfare Portals**: Maharashtra, Karnataka, Tamil Nadu, Delhi (NCT), Uttar Pradesh, and West Bengal profiles reflecting district oversight variations (DWCDO, DCPO, DCPU, District Collector, DPO, DM, CWC, JJB, SCPCR).

## Privacy-Safe Sample Data Notice
All six rows in `SAMPLE_INSTITUTIONS` are explicitly labeled `dataLayer: 'illustrative_sample'` with synthetic sample codes (e.g., `SAMPLE-MH-PUN-CH01`) and demonstrate:
1. Active registered Children’s Home with closed corrective action.
2. Open Shelter with open administrative corrective actions.
3. Specialised Adoption Agency (SAA) with pending renewal (`Form 27` → `Form 28`).
4. Observation Home with **stale (>180 days)** verification.
5. Children’s Home with **unavailable** official source record.
6. Special Home with **conflicting** notice values shown side-by-side.

## Accessibility & Mobile Support
- Single `<h1>`, semantic `<main>`, `<section aria-labelledby>`, `<article>`, and search landmark.
- Accessible `role="tablist"` with keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), `aria-selected`, `aria-controls`, and `aria-live="polite"` status announcements.
- Visible `:focus-visible` outlines, high-contrast status badges, `prefers-reduced-motion` support, and stacked mobile layout under `640px`.

## Update Cadence
- Central statutes & forms: reviewed quarterly.
- State portal availability & link integrity: audited monthly.
- Illustrative sample scenarios: updated whenever JJ Model Rules forms or statutory references change.

## Verification Commands
```bash
npx vitest run src/features/childCareInstitutionPortal/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/childCareInstitutionPortal/ src/learn/routes/child-care-institution-safeguarding-portal.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/childCareInstitutionPortal/ src/learn/routes/child-care-institution-safeguarding-portal.js
npm run build
```
