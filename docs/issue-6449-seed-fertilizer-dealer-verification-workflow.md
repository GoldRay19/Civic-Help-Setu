# Seed & Fertilizer Dealer Licence Verification, Stock Disclosure & Complaint Workflow (`#6449`)

- **Issue:** `#6449` — `[NSOC26][level3][feature] Seed and Fertilizer Dealer Licence Verification, Stock Disclosure and Complaint Workflow`
- **Route:** `/learn/seed-fertilizer-dealer-verification-workflow` (auto-discovered via [`src/learn/routes/seed-fertilizer-dealer-verification-workflow.js`](../src/learn/routes/seed-fertilizer-dealer-verification-workflow.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `api/[...path].js`, locale JSONs, or `.gravitas/contract.json`)
- **Feature Module:** [`src/features/seedFertilizerDealerVerification/`](../src/features/seedFertilizerDealerVerification/)
- **Schema Version:** `1.0.0`

## Purpose & Scope Boundaries

Citizens and farmers often need a plain-language way to understand what authorization documents a seed or fertilizer dealer must display, how daily stock/price boards and invoices work, what to inspect on bags/seed tags before buying, and how to preserve evidence and escalate complaints to the correct Agriculture Department office.

**What this tool does NOT do:**
- Does **not** connect to live government licence registries or verify legal/technical dealer eligibility.
- Does **not** submit applications, complaints, or lab requests to any government portal or officer.
- Does **not** replace statutory inspection or official 3-sample sealing by a notified Seed Inspector or Fertiliser Inspector.
- Does **not** collect, transmit, or store real personal data.

## Complementary Relationship to Existing Agri/Input Pages

- `/learn/district-seed-distribution-centre-directory` (`src/features/districtSeedDistribution/`): government seed distribution centres and seasonal notices.
- `src/data/nsoc26-guides/fertilizer-quality-dealer-bill-stock-refusal-complaint.js`: static concise guide card for fertilizer bill/stock refusal.
- `src/services/upAgriAdulterationService.js`: Uttar Pradesh–specific adulteration petition helper service.
- `/learn/seed-fertilizer-dealer-verification-workflow` (`#6449`): adds a **multi-state, multi-department public workflow** covering **both seeds and fertilizers**, **statutory forms decoder (`Form A/A1/A2/B/C/J/K/L/M/O`)**, **synthetic sample dealer & stock-board disclosure illustrations**, **in-shop authorization self-check**, **package/invoice checklist**, **anti-self-sampling evidence checklist**, **privacy-redacted local draft builder & Markdown export**, **state-aware escalation ladder**, and **source freshness / unavailable-link audit with formula-safe CSV export**.

## Statutory Accuracy Note

Rules and form references are aligned with official public government summaries checked on `2026-12-29`:
- **Seeds Act, 1966:** Sections 6 (minimum germination/purity limits & label particulars), 7 (regulation of sale of notified seeds), 14 (Seed Inspector powers), 15 (mandatory 3-sample notice & sealing), and 16 (State Seed Analyst & Central Seed Laboratory referee report).
- **Seeds (Control) Order, 1983:** Clauses 4 (`Form A` application), 5 (`Form B` licence certificate displayed prominently), 7 (`Form C` renewal), 8 (daily opening/closing stock & price display), 9 (cash/credit memo), 12–13 (Seed Inspector appointment & powers), and 15 (suspension/cancellation).
- **Fertiliser (Inorganic, Organic or Mixed) (Control) Order, 1985 (FCO):** Clauses 4 (daily opening stock & price list display), 5 (`Form M` mandatory cash/credit memo), 8 (`Form A1` Memorandum of Intimation & `Form A2` Acknowledgement), `Form O` (Certificate of Source), 19 (prohibition of adulterated/non-standard fertilisers), 21 (packaging & marking), 28 (Fertiliser Inspector powers & `Form J` sampling details in duplicate for 3 wax-sealed samples), and 30 (7-day dispatch to notified lab with `Form K`; report in `Form L` / `L-1` / `L-2`).
- **Essential Commodities Act, 1955** & **Consumer Protection Act, 2019**.

## Official Sources & Freshness Policy

All clickable links enforce strict HTTPS `.gov.in` / `.nic.in` validation (`isSafeOfficialGovUrl`), carry explicit `jurisdiction`, `authority`, `lastVerifiedDate`, and `reviewCadenceDays`, and surface freshness states (`fresh`, `review_due_soon`, `stale`, `unavailable`, `archived`, `missing_provenance`).

| Scope | Portal / Source | URL | Status Note (`2026-12-29`) |
| --- | --- | --- | --- |
| National (Seeds) | SATHI Portal (DA&FW / NIC) | `https://seedtrace.gov.in/` | Recently verified |
| National (Fertilizers) | e-Urvarak / iFMS (Dept. of Fertilizers) | `https://urvarak.nic.in/` | Recently verified |
| National (Policy) | Department of Fertilizers | `https://www.fert.nic.in/` | Recently verified |
| National (QC & Labs) | DA&FW (CFQC&TI Faridabad & RFCLs) | `https://www.da.gov.in/` | Review due soon (`2026-09-20`, 120d cadence) |
| National (Laws) | India Code | `https://www.indiacode.nic.in/` | Recently verified |
| National (Grievance) | CPGRAMS | `https://pgportal.gov.in/` | Recently verified |
| National (Consumer) | National Consumer Helpline (`1915`) | `https://consumerhelpline.gov.in/` | Recently verified |
| National (Consumer Filing) | e-Jagriti | `https://e-jagriti.gov.in/` | Recently verified |
| National (Legacy) | e-Daakhil | `https://edaakhil.nic.in/` | Archived / transition (`2025-11-15`) |
| National (Legacy HTTP) | SeedNet India | *(link withheld)* | Unavailable / HTTP-only legacy host |
| Fallback Directory | National Portal of India — States & UTs | `https://www.india.gov.in/official-website-states-and-union-territories` | Recently verified |
| Bihar | DBT Agriculture Licence Check | `https://dbtagriculture.bihar.gov.in/Licence/` | Recently verified |
| Maharashtra | Dept. of Agriculture & Aaple Sarkar | `https://agri.maharashtra.gov.in/`, `https://aaplesarkar.mahaonline.gov.in/` | Recently verified |
| Uttar Pradesh | DARSHAN Portal | `https://agridarshan.up.gov.in/` | Recently verified |
| Karnataka | Raita Mitra | `https://raitamitra.karnataka.gov.in/` | Recently verified |
| Tamil Nadu | AGRISNET | `https://www.tnagrisnet.tn.gov.in/` | Recently verified |
| Gujarat | iKhedut Portal | `https://ikhedut.gujarat.gov.in/` | Stale / overdue (`2026-06-15`, 180d cadence) |
| Punjab | Dept. of Agriculture & Farmers Welfare | `https://agripb.gov.in/` | Recently verified |
| Rajasthan | Raj Kisan Sathi | `https://rajkisan.rajasthan.gov.in/` | Recently verified |
| Haryana | Agriculture & Farmers Welfare Dept. | `https://agriharyana.gov.in/` | Recently verified |
| Telangana | Agri OLMS | `https://agriolms.telangana.gov.in/` | Recently verified |
| Odisha | e-Licensing System | `https://odishaagrilicense.nic.in/` | Recently verified |
| Assam | Sewa Setu | `https://sewasetu.assam.gov.in/` | Recently verified |
| Kerala | K-SWIFT & Dept. of Agriculture | `https://kswift.kerala.gov.in/`, `https://keralaagriculture.gov.in/` | Recently verified |

Official public helplines referenced: **Kisan Call Centre (`1800-180-1551`)** and **National Consumer Helpline (`1915`)**.

## Privacy & Sample Data

- All `SAMPLE_DEALER_FIXTURES` are synthetic (`isSyntheticSample: true`, `SYN-*` IDs, fictional district labels) and contain zero real personal names, shop addresses, phone numbers, emails, Aadhaar/PAN, or live licence numbers.
- `privacy.js` scans for Aadhaar, PAN, IFSC, long bank account sequences, UPI handles, emails, 10-digit Indian mobile numbers, and secret keywords (`OTP`, `password`, `PIN`, etc.), redacts supported patterns before `localStorage` persistence (with in-memory fallback), masks licence/batch/acknowledgement codes to trailing characters, and neutralizes CSV formula injection prefixes (`=`, `+`, `-`, `@`, `\t`).

## Accessibility & Responsive Layout

- Single `<h1>`, semantic landmarks (`main`, `nav`, `header`, `section`, `footer`), WAI-ARIA `tablist`/`tab`/`tabpanel` with `ArrowLeft`, `ArrowRight`, `Home`, and `End` keyboard navigation.
- Explicit `<label htmlFor>` associations, `aria-invalid`/`aria-describedby` validation errors, `role="alert"` for errors/privacy warnings, `role="status"` + `aria-live="polite"` for live filter counts and progress updates, `progressbar` roles, `44px` minimum tap targets, visible `:focus-visible` outlines, responsive `≤640px` layout, and `@media print` styling.

## Verification Commands

```bash
npx vitest run src/features/seedFertilizerDealerVerification/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/seedFertilizerDealerVerification/ src/learn/routes/seed-fertilizer-dealer-verification-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/seedFertilizerDealerVerification/ src/learn/routes/seed-fertilizer-dealer-verification-workflow.js
npm run contracts:check
npm run build
```
