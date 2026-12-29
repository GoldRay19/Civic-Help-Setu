# State Veterinary Hospital Service Availability & Livestock Vaccination Calendar (`#6450`)

- **Issue:** `#6450` — `[NSOC26][level3][feature] State Veterinary Hospital Service Availability and Livestock Vaccination Calendar`
- **Route:** `/learn/state-veterinary-hospital-vaccination-calendar` (auto-discovered via [`src/learn/routes/state-veterinary-hospital-vaccination-calendar.js`](../src/learn/routes/state-veterinary-hospital-vaccination-calendar.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/stateVeterinaryVaccinationCalendar/`](../src/features/stateVeterinaryVaccinationCalendar/)
- **Schema Version:** `1.0.0`

## Purpose & Scope Boundaries

Citizens and livestock keepers often struggle to tell which government veterinary hospital, dispensary, mobile veterinary unit (`1962`), or vaccination camp is officially responsible for their district and animal species—or whether a published schedule PDF is current or inaccessible. This workflow provides a multi-state, multi-department directory, vaccination protocol calendar, emergency contact view, step-by-step document checklist, and local reporting draft workflow grounded strictly in dated HTTPS `.gov.in` sources.

**What this tool does NOT do:**
- Does **not** submit applications, bookings, or reports to any government department or veterinary officer.
- Does **not** verify legal/scheme eligibility, diagnose animal illness, confirm live vaccine stock, or dispatch emergency mobile veterinary units.
- Does **not** invent local clinic hours, district camp dates, fees, street addresses, or personal staff contacts; unverified values are marked explicitly.
- Does **not** collect or store real personal data.

## Complementary Relationship to Existing Veterinary Pages

- `/veterinary-services` (`src/components/veterinary/`): compact service finder and moderation observation form (`#5428`).
- `/learn/district-veterinary-coverage-hub` (`src/features/districtVeterinaryCoverageHub/`): notice coordination hub and community observation workspace (`#5457`).
- `/learn/state-veterinary-hospital-vaccination-calendar` (`#6450`): adds **species & service multi-facet filtering**, a **structured DAHD/LHDCP/NADCP livestock vaccination calendar**, **facility update timestamps** (`lastUpdatedAt` + `lastVerifiedDate` + review cadence), **multi-state department portals** (Delhi, Kerala, Chandigarh, Maharashtra, Karnataka, Tamil Nadu, Chhattisgarh, National), a **digital/physical accessibility barrier reporting draft workflow**, and **formula-safe CSV / Markdown / JSON exports**.

## Information Layers & Freshness Classification

| Layer | Purpose | Treated as Official Order? |
| --- | --- | --- |
| `official_public` | Central, state, UT, or district `.gov.in`/`.nic.in` sources | Official reference (subject to freshness & reachability checks) |
| `broadcaster_report` | Public broadcaster report (Akashvani News) | **No** — awareness only |
| `archived_official` | Historical government press release (e.g., PIB 2021) | **No** — historical context only |
| `local_report_draft` | User-created inaccurate/inaccessible service report draft | **No** — local draft only, never submitted |

Freshness states computed against `referenceDate` (`2026-12-29` default): `fresh`, `review_due_soon` (≥70% of cadence or future date skew), `stale` (≥ cadence days, archived, or stale roster), `unavailable` (unreachable at last check), `broadcaster`, and `missing_provenance`.

## Official Sources Used

All sample catalog entries reference verified HTTPS `.gov.in` sources and carry explicit `jurisdiction`, `publishedDate`, `lastUpdatedAt` (facilities), `lastVerifiedDate`, and `reviewCadenceDays`:

- DAHD (GoI) — Livestock Health & Disease Control Programme (LHDCP / NADCP / ESVHD-MVU `1962`): `https://www.dahd.gov.in/schemes-programmes/lhdcp`
- National Portal of India — State & UT Official Websites Directory: `https://www.india.gov.in/official-website-states-and-union-territories`
- Delhi Development Department — 24x7 Emergency Veterinary Hospital, Tis Hazari: `https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari`
- Delhi Development Department — Directory of Officers & Employees (Ghitorni, p. 4): `https://development.delhi.gov.in/sites/default/files/inline-files/directory_of_officers_and_employees.pdf#page=4`
- Kerala AHD — Mobile Veterinary Unit / `1962` *(flagged unavailable)*: `https://ahd.kerala.gov.in/en/mobile-veterinary-unit/`
- Kerala AHD — Kottayam District Veterinary Centre *(flagged unavailable)*: `https://ahd.kerala.gov.in/en/kottayam/`
- Kerala AHD — Profile 2020 PDF roster *(flagged stale & unavailable)*: `https://ahd.kerala.gov.in/images/pdf/profile_2020.pdf#page=72`
- Chandigarh AHD — Citizen Charter (Form A certificate reference, p. 27): `https://chandigarh.gov.in/sites/default/files/documents/citizen_charter_ahus.pdf#page=27`
- Commissionerate of Animal Husbandry, Maharashtra: `https://ahd.maharashtra.gov.in/`
- Department of Animal Husbandry and Veterinary Services, Karnataka: `https://ahvs.karnataka.gov.in/`
- Tamil Nadu Animal Husbandry Schemes Portal: `https://tnahschemes.tn.gov.in/`
- Surguja District Administration — Sakalo Avian Influenza Notice *(flagged stale past 7-day cadence)*: `https://surguja.gov.in/en/document/following-an-investigation-into-avian-influenza-a-positive-report-has-been-received-consequently-the-area-within-a-1-kilometer-radius-of-the-government-poultry-farm-in-sakalo-ambikapur-is-declare/`
- Animal Welfare Board of India — Police Handbook (p. 9): `https://awbi.gov.in/uploads/regulations/174073569382IO_HandBook_compressed.pdf#page=9`
- Akashvani News — Kollam avian influenza broadcast report *(broadcaster layer)*: `https://newsonair.gov.in/bird-flu-confirmed-in-kollam-district-of-keralam/`
- Ministry of Health and Family Welfare via PIB (2021 release) *(archived layer)*: `https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1686569&lang=2&reg=48`

## Privacy & Sample Data

- No real citizen names, personal phone numbers, emails, Aadhaar/PAN/Voter IDs, or bank details appear in the catalog, documentation, or test fixtures (tests use clearly synthetic strings only).
- Only the official published national short-code helpline `1962` appears as a phone number.
- User-entered report drafts and reference notes run through `privacy.js` (`scanSensitiveInput`, `redactSensitiveText`, `maskReferenceCode`) before saving to `localStorage` (with safe in-memory fallback when blocked/SSR).
- CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Accessibility & Responsive Layout

- Single `<h1>`, semantic landmarks (`main`, `header`, `nav`, `section`, `aside`), WAI-ARIA `tablist`/`tab`/`tabpanel` with `ArrowLeft`, `ArrowRight`, `Home`, and `End` keyboard navigation.
- Explicit `<label htmlFor>` bindings, `aria-invalid`/`aria-describedby` validation errors, `role="alert"` for errors, `role="status"` + `aria-live="polite"` for filter counts and draft actions, visible focus outlines, mobile breakpoints (`≤640px`), and `@media print` rules.

## Verification Commands

```bash
npx vitest run src/features/stateVeterinaryVaccinationCalendar/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateVeterinaryVaccinationCalendar/ src/learn/routes/state-veterinary-hospital-vaccination-calendar.js
npm run lint:security
npm run contracts:check
npm run build
```
