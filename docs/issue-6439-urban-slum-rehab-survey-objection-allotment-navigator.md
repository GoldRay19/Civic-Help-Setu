# Urban Slum Rehabilitation Survey, Objection and Allotment Record Navigator (`#6439`)

## Route & Conflict-Free Registration
- **URL:** `/learn/urban-slum-rehab-survey-objection-allotment-navigator`
- **Auto-discovered route file:** [`src/learn/routes/urban-slum-rehab-survey-objection-allotment-navigator.js`](../src/learn/routes/urban-slum-rehab-survey-objection-allotment-navigator.js)
  - Automatically picked up by `src/learn/LearnRoutes.jsx` with **zero edits** to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or shared locale files.
- **Read-only cross-links to existing Civic Help Setu tools (no duplication):**
  - `/learn/slum-rehab-transit-rent-tracker` — transit-rent ledger and payment-delay documentation (`#6132`)
  - `/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference` — static printable reference guide

## Scope & Files Added
| File | Responsibility |
| --- | --- |
| `src/learn/routes/urban-slum-rehab-survey-objection-allotment-navigator.js` | Conflict-free dynamic route registration inside `/learn`. |
| `src/features/urbanSlumRehabNavigator/catalog.js` | 5-stage workflow guide, multi-state official authority catalog, ward-wise official link directory, stage-mapped document checklist, versioned notice register (`verified_rule` vs `local_update`), L1–L5 escalation ladder, plain-language glossary, and strictly synthetic sample cases. |
| `src/features/urbanSlumRehabNavigator/schemas.js` | Strict ISO calendar date checks, schema validators for sources/authorities/wards/notices/objection inputs/user references, and draft normalization. |
| `src/features/urbanSlumRehabNavigator/privacy.js` | PII detection and idempotent redaction, masked reference display, HTTPS `.gov.in` / `.nic.in` URL allowlist validation, CSV formula neutralization, and log sanitization. |
| `src/features/urbanSlumRehabNavigator/storage.js` | Versioned `localStorage` persistence with corrupt-payload recovery, session-only mode, and SSR/private-browsing in-memory fallback. |
| `src/features/urbanSlumRehabNavigator/engine.js` | Freshness evaluator (`180d` verified rules / `90d` local updates + `unavailable`, `conflicting`, `unverified`, `superseded`), multi-axis filters, notice version-chain diff builder, informational objection-window calculator, checklist progress math, project-grouped chronology view, and segregated text/JSON/CSV exporters. |
| `src/features/urbanSlumRehabNavigator/NavigatorPanels.jsx` | Modular accessible UI panels for all 6 tabs. |
| `src/features/urbanSlumRehabNavigator/UrbanSlumRehabNavigator.jsx` | Main navigator shell with WAI-ARIA `tablist`, keyboard roving focus, live region announcements, offline/error retry banner, session-only toggle, low-bandwidth mode, and clear-data control. |
| `src/features/urbanSlumRehabNavigator/navigator.css` | Theme-aware dark/light CSS with focus outlines, mobile layouts, reduced-motion, low-bandwidth, and `@media print` rules. |
| `src/features/urbanSlumRehabNavigator/*.test.{js,jsx}` | Schema, privacy, storage, engine, UI/a11y/edge-case, and SSR test suites. |

## Official Sources & Freshness Register (`2026-12-29`)
Every clickable URL is restricted to HTTPS `.gov.in` or `.nic.in` domains:

| Jurisdiction / Authority | Official URL | Snapshot Status | Last Verified |
| --- | --- | --- | --- |
| National — MoHUA | `https://mohua.gov.in/` | `current` | `2026-12-29` |
| National — PMAY-Urban | `https://pmay-urban.gov.in/` | `current` | `2026-12-29` |
| National — PMAY-Urban MIS | `https://pmaymis.gov.in/` | `current` | `2026-12-29` |
| National — CPGRAMS | `https://pgportal.gov.in/` | `current` | `2026-12-29` |
| National — India Code | `https://www.indiacode.nic.in/` | `current` | `2026-12-29` |
| Maharashtra — SRA Mumbai (helpline `022-69125800`) | `https://sra.gov.in/` | `current` | `2026-12-29` |
| Maharashtra — AGRC (formerly HPC) | `https://mahhsghpc.gov.in/` | `current` | `2026-12-29` |
| Maharashtra — MHADA | `https://www.mhada.gov.in/` | `current` | `2026-12-29` |
| Delhi (NCT) — DDA | `https://dda.gov.in/` | `current` | `2026-12-29` |
| Delhi (NCT) — GNCTD | `https://delhi.gov.in/` | `current` | `2026-12-29` |
| Gujarat — UDD Gujarat | `https://udd.gujarat.gov.in/` | `current` | `2026-12-29` |
| Gujarat — Gujarat Housing Board | `https://www.gujarathousingboard.gujarat.gov.in/` | `current` | `2026-12-29` |
| Karnataka — Dept. of Housing (KSDB parent) | `https://housing.karnataka.gov.in/` | `stale` (>180 days) | `2026-06-15` |
| Tamil Nadu — TNUHDB | `https://tnuhdb.tn.gov.in/` | `conflicting` (overlapping circular demo) | `2026-11-12` |
| Odisha — HUDD Odisha & BDA | `https://urban.odisha.gov.in/`, `https://bda.gov.in/` | `unavailable` (PDF pending) | `2026-08-20` |
| Odisha — Bhulekh Land Records | `https://bhulekh.ori.nic.in/` | `current` | `2026-12-29` |
| Telangana — TGHB & 2BHK Portal | `https://tghb.telangana.gov.in/`, `https://2bhk.telangana.gov.in/` | `unverified` | `null` |

Cut-off dates, objection deadlines, and allotment draws are intentionally never hardcoded as live deadlines; illustrative ward-level notices are visibly tagged **Local / Ward Update** so residents always distinguish verified statutory baselines from local updates.

## Synthetic Sample Data (Zero Personal Information)
`SYNTHETIC_SAMPLE_CASES` in `catalog.js` contains three invented examples (`SAMPLE-SRA-W12-104`, `SAMPLE-OBJ-W12-209`, `SAMPLE-DDA-Z04-315`) using synthetic cluster aliases (`SYNTH-CLUSTER-WEST-A`, `SYNTH-CLUSTER-DELHI-B`) and ward labels (`Example Ward H-East (Synthetic)`). Zero real personal names, Aadhaar/PAN/Voter IDs, bank accounts, emails, phone numbers, or coordinates are included.

## Privacy, Accessibility & Non-Goals
- **No submission or eligibility claim:** Prominent disclaimer on the hero banner, objection calculator, and every export states Civic Help Setu does not submit applications or objections, check live status, verify legal/technical eligibility, or guarantee tenement allotment.
- **Data separation:** UI panels, filters, and text/JSON/CSV exports strictly separate `verified_official_reference`, `local_updates`, and `user_entered_notes`.
- **Privacy by default:** Sensitive patterns (Aadhaar/12-digit IDs, PAN, Voter/Ration/BPL refs, bank/IFSC/UPI, phones, emails, OTP/passwords, kinship/titled names, Indian GPS coordinates) are flagged and redacted before saving or exporting. Optional **Session-only mode** skips `localStorage`.
- **Accessibility:** Skip links, single `<h1>`, WAI-ARIA `tablist` with roving keyboard focus (`ArrowLeft`/`ArrowRight`/`Home`/`End`), polite live announcements, high-contrast dark/light focus outlines, text + badge indicators, responsive layouts, low-bandwidth mode, reduced-motion, and print stylesheet.

## Verification Commands
```bash
npx vitest run src/features/urbanSlumRehabNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanSlumRehabNavigator src/learn/routes/urban-slum-rehab-survey-objection-allotment-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/urbanSlumRehabNavigator src/learn/routes/urban-slum-rehab-survey-objection-allotment-navigator.js
npm run build
```

## Known Limitations
- Built-in ward directory entries label portal-level scopes (`city_portal`, `zone_office`, `state_portal`) rather than scraping live ward PDFs, because Civic Help Setu has no live municipal integration.
- The objection-window calculator estimates calendar days only and does not compute state-specific public-holiday exclusions.
