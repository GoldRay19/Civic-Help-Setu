# Agricultural Soil Testing Sample Submission & Laboratory Result Interpretation Guide (`#6448`)

- **Issue:** `#6448` — `[NSOC26][level3][feature] Agricultural Soil Testing Sample Submission and Laboratory Result Interpretation Guide`
- **Route:** `/learn/agricultural-soil-testing-guide` (auto-discovered via [`src/learn/routes/agricultural-soil-testing-guide.js`](../src/learn/routes/agricultural-soil-testing-guide.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `api/[...path].js`, locale JSONs, or `.gravitas/contract.json`)
- **Feature Module:** [`src/features/agriculturalSoilTestingGuide/`](../src/features/agriculturalSoilTestingGuide/)
- **Schema Version:** `1.0.0`
- **Reference Verification Date:** `2026-12-29`

## Purpose & Scope Boundaries

This guide gives farmers and citizens a plain-language, responsive, privacy-conscious workflow covering:
1. **Composite soil sample collection** — uniform-plot zoning, crop/depth profiles (`0–15 cm`, `0–30 cm`, separate `0–30 / 30–60 / 60–90 cm` orchard horizons, and problem-soil patch splitting), V-cut/auger zig-zag collection, cone-and-quartering to ~500 g, shade air-drying only, contamination exclusions, required/optional documents, and a printable privacy-safe bag tag.
2. **Authorized laboratory directory & intake routes** — multi-state/UT, department, laboratory category (`District STL`, `KVK`, `SAU`, `Mobile Van`, `Village Mini-Lab`, and private-lab verification note), and service-variation filters across 16 states plus national/UT fallbacks, with an authorization self-check and empty-state fallback routes.
3. **Privacy-safe local sample tracker** — browser-local tracking (`localStorage` with in-memory fallback) covering collection/submission dates, masked receipt references, 8-stage progression, follow-up inquiry prompts (explicitly **not** SLA breach claims), automatic PII redaction, formula-safe CSV export, and Markdown preparation-sheet export.
4. **Result retrieval & non-prescriptive Soil Health Card (SHC) interpreter** — 12-parameter baseline DA&FW / ICAR-IISS reference bands (`pH, EC, OC, N, P, K, S, Zn, Fe, Mn, Cu, B`), exact unit preservation, missing-unit & plausibility anomaly flags, `mg/kg ↔ ppm` mass-fraction equivalence helper (explicitly refusing `kg/ha` conversion), interactive dosage-prescription refusal guardrail redirecting to local experts, and retrieval troubleshooting.
5. **Regional service contacts & source verification audit** — 5-tier escalation ladder (village/block extension → issuing STL chemist → District KVK/SAU → District/State Agriculture Dept → Kisan Call Centre `1800-180-1551` & CPGRAMS) and a dated source audit table surfacing `fresh`, `review_due_soon`, `stale`, `archived`, and `unavailable` / withheld-link entries.

**What this workflow explicitly does NOT do:**
- Does **not** submit applications, samples, or correction requests to any government portal.
- Does **not** verify live laboratory opening hours, fees, or NABL/state accreditation status.
- Does **not** prescribe crop-specific chemical fertilizer, lime, gypsum, or pesticide dosages or substitute for local extension officers / KVK soil scientists.
- Does **not** collect, transmit, or store real personal data.

## Complementary Relationship to Existing Soil Modules

Zero existing soil modules were modified:
- [`src/services/issue3354SoilHealthCardService.js`](../src/services/issue3354SoilHealthCardService.js) (`#3354`): SHC record retrieval & mismatch correction checklist service.
- `/learn/soil-testing-report-explainer` (`src/features/nsoc26-3170-soil-report/`, `#3170`): single-report manual transcription & versioned correction history.
- `/learn/state-soil-health-card-collection-centres` (`src/features/soilHealthCardCollectionCentres/`): blank editorial source-research checklist for collection centres.
- `/learn/agricultural-soil-testing-guide` (`#6448`): end-to-end sample-collection-to-result-interpretation guide with interactive composite sampling planner, multi-state lab route directory, local masked sample tracker, 12-parameter non-prescriptive interpreter with dosage guardrail, regional escalation ladder, and live freshness/unavailable-source audit.

## Official Sources & Freshness Policy

Clickable links enforce strict HTTPS validation against `.gov.in`, `.nic.in`, and `.res.in` hosts (`isSafeOfficialGovUrl`). Every entry carries issuing authority, jurisdiction, `lastVerifiedDate`, `reviewCadenceDays`, and freshness status relative to `2026-12-29`.

| Scope | Source / Portal | URL | Status (`2026-12-29`) |
| --- | --- | --- | --- |
| National | Soil Health Card (SHC) Portal (DA&FW) | `https://soilhealth.dac.gov.in/` | Recently verified |
| National | DA&FW Main Portal | `https://www.da.gov.in/` | Review due soon (`2026-10-08`, 90d cadence) |
| National | ICAR-KVK Portal | `https://kvk.icar.gov.in/` | Recently verified |
| National | ICAR-Indian Institute of Soil Science | `https://iiss.res.in/` | Recently verified |
| National | ICAR-CCARI Soil Sampling Protocol | `https://ccari.res.in/` | Recently verified (`2026-11-20`, 180d) |
| National | Kisan Call Centre (`1800-180-1551`) | `https://dackkms.gov.in/` | Recently verified |
| National | CPGRAMS Public Grievance Portal | `https://pgportal.gov.in/` | Recently verified |
| National Fallback | National Portal of India — States & UTs | `https://www.india.gov.in/official-website-states-and-union-territories` | Recently verified |
| National (Legacy) | Farmers’ Portal | `https://farmer.gov.in/` | Stale (`2026-06-10`, 120d cadence) |
| National (Archive) | SHC Cycle-I Legacy Card Format Notice | `https://soilhealth.dac.gov.in/` | Archived (`2025-11-15`) |
| Regional (Withheld) | Legacy Unencrypted District Lab Microsite | *(link withheld)* | Unavailable (HTTP-only link withheld) |
| State Portals (16) | MH, UP, PB, KA, TN, RJ, GJ (`stale` `2026-07-01`), BR, HR, TG, AP, MP, OD, KL, WB, AS | Official state `.gov.in` portals (see `catalog.js`) | Dated individually in Tab 5 |

## Privacy & Synthetic Sample Data

- All `SYNTHETIC_SAMPLE_TRACKS` (`SYN-ST-2026-*`), `SYNTHETIC_RESULT_PRESETS`, and `recordType: 'synthetic_sample_lab'` directory entries are clearly labelled fictional illustrations with zero real personal names, phones, emails, addresses, Aadhaar/PAN, or live lab receipt IDs.
- `privacy.js` detects and redacts Aadhaar, PAN, IFSC, long bank account sequences, emails, UPI handles, 10-digit Indian mobile numbers, and secret keywords (`OTP`, `password`, `PIN`, `CVV`, `passcode`) prior to `localStorage` persistence and export, masks reference IDs to trailing 4 characters, and neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`).

## Accessibility & Responsive Layout

- Single `<h1>`, skip link, semantic landmarks (`header`, `nav`, `main`, `section`, `footer`), WAI-ARIA `tablist`/`tab`/`tabpanel` with `ArrowLeft`, `ArrowRight`, `Home`, and `End` keyboard navigation.
- Explicit `<label htmlFor>` associations, `aria-invalid`/`aria-describedby` validation errors, `role="alert"` warnings, `role="status"` + `aria-live="polite"` feedback, `progressbar` indicators, `44px` minimum touch targets, visible `:focus-visible` outlines, responsive `≤820px` and `≤640px` layouts, and `@media print` styling.

## Verification Commands

```bash
npx vitest run src/features/agriculturalSoilTestingGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/agriculturalSoilTestingGuide/ src/learn/routes/agricultural-soil-testing-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/agriculturalSoilTestingGuide/ src/learn/routes/agricultural-soil-testing-guide.js
npm run contracts:check
npm run build
```
