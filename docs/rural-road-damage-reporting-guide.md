# Rural Road Damage Reporting & Maintenance Follow-Up Guide (#7863)

Route: `/learn/rural-road-damage-reporting-guide`

## Scope and boundaries

This workspace helps residents prepare a plain-language complaint for a damaged rural road, identify which local engineering authority is likely responsible, gather safe location and photo evidence, check for duplicate local reports, and keep self-recorded follow-up reminders.

- **Not a government portal:** Civic Help Setu does not submit complaints, sync with government ticket databases, inspect roads, dispatch emergency services, or guarantee repairs or turnaround timelines.
- **Local-only and privacy-minimized:** Checklists, complaint drafts, and follow-up reminders stay in `localStorage` (falling back to session memory if storage is blocked or corrupted). No photos, EXIF data, exact home addresses, exact GPS coordinates, or personal identifiers (name, phone, email, Aadhaar, PAN, vehicle plate) are collected or uploaded.
- **Explicit unknowns:** State-specific rural road portals, department names, phone numbers, and citizen-charter timelines are intentionally unbundled and marked unavailable rather than invented. Users are directed to IGOD (`https://igod.gov.in/`) and their local Block/District office.

## Architecture

Auto-registered via `src/learn/routes/rural-road-damage-reporting-guide.js` (no changes to `src/App.jsx` or shared backend files).

- `src/features/ruralRoadDamageReporting/schema.js` — constants, enums, host allowlist, and version metadata (`RRDR-2026.12.1`).
- `src/features/ruralRoadDamageReporting/catalog.js` — authoritative `.gov.in`/`.nic.in` sources, plain-language steps, location & photo guidance, checklist, duplicate rules, and status limitations.
- `src/features/ruralRoadDamageReporting/privacy.js` — forbidden-key stripping, PII detection/redaction, reference ID masking, HTTPS allowlist check, and ISO date validation.
- `src/features/ruralRoadDamageReporting/engine.js` — source freshness evaluation, authority routing, duplicate-report detection (weighted overlap + 30-day window without silent merging), coarse coordinate privacy checker, validation, and draft text builder.
- `src/features/ruralRoadDamageReporting/storage.js` — safe `localStorage` wrapper with automatic in-memory fallback and re-sanitization on load/save.
- `src/features/ruralRoadDamageReporting/WorkflowPanels.jsx` — 4 modular, accessible panels.
- `src/features/ruralRoadDamageReporting/RuralRoadDamageReportingGuide.jsx` — shell with skip link, live region, offline/loading/error/retry states, keyboard-navigable WAI-ARIA tabs, print support, and clear-all-data control.
- `src/features/ruralRoadDamageReporting/workspace.css` — scoped, mobile-first, high-contrast responsive styles (`rrdr-*`).

## Authoritative government sources

| Authority / Source | URL | Jurisdiction | Last verified |
| --- | --- | --- | --- |
| NRIDA / MoRD — PMGSY Portal | `https://pmgsy.nic.in/` | All India — PMGSY rural roads | 2026-12-30 |
| NRIDA Annual Report 2024-25 (Meri Sadak overview) | `https://pmgsy.nic.in/sites/default/files/annual_report/Annual%20Report%202024-25English.pdf` | All India — PMGSY & non-PMGSY feedback overview | 2026-12-28 |
| Department of Rural Development (MoRD) | `https://dord.gov.in/` | All India — PMGSY & Meri Sadak info | 2026-12-30 |
| Gov.in AppStore (Meri Sadak repository) | `https://apps.gov.in/` | All India — Official app directory | 2026-12-30 |
| OMMAS | `https://omms.nic.in/` | All India — PMGSY works & quality records | 2026-12-30 |
| eMARG | `https://emarg.gov.in/` | All India — PMGSY post-construction DLP maintenance | 2026-12-30 |
| NRIDA PBMC Maintenance SOP | `https://www.pmgsy.nic.in/sites/default/files/SOP_PBMC.pdf` | All India — Technical maintenance guidance | 2026-12-28 |
| eGramSwaraj (MoPR) | `https://egramswaraj.gov.in/` | All India — Gram, Block & District Panchayats | 2026-12-30 |
| Local Government Directory (LGD) | `https://lgdirectory.gov.in/` | All India — Village/Block/GP/District codes | 2026-12-30 |
| CPGRAMS (DARPG) | `https://pgportal.gov.in/` | All India — Central & forwarded grievances | 2026-12-30 |
| RTI Online (DoPT) | `https://rtionline.gov.in/` | All India — Central public authorities only | 2026-12-30 |
| IGOD | `https://igod.gov.in/` | All India — State PWD & district directory | 2026-12-30 |
| NHAI | `https://nhai.gov.in/` | All India — Entrusted National Highways only | 2026-12-30 |
| ERSS 112 (MHA) | `https://112.gov.in/` | All India — Active life-safety emergencies only | 2026-12-30 |

Publication dates are marked `null` ("Not established in snapshot") where not confirmed. State-specific road portals and SLAs are explicitly marked `unavailable` rather than inferred.

## Verification

```bash
npx vitest run src/features/ruralRoadDamageReporting/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/ruralRoadDamageReporting/ src/learn/routes/rural-road-damage-reporting-guide.js
npm run lint:security
npm run build
```
