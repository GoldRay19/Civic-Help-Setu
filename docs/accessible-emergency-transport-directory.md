# Accessible Emergency Transport & Evacuation Assistance Directory (`#8042`)

## Route & Integration
- **Auto-discovered route:** `/learn/accessible-emergency-transport-directory`
  - Registry file: [`src/learn/routes/accessible-emergency-transport-directory.js`](../src/learn/routes/accessible-emergency-transport-directory.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, integrating into the `/learn` directory without merge conflicts in `App.jsx` or `Navbar.jsx`).
- **Feature directory:** [`src/features/accessibleEmergencyTransportDirectory/`](../src/features/accessibleEmergencyTransportDirectory/)
  - `catalog.js` — Official references (`dataKind: 'official_reference'`), language coverage metadata, state authority profiles (`Odisha`, `Kerala`, `Assam`), minimal request-preparation checklist, text-first guidance, and privacy-safe illustrative sample provider records (`verified`, `incomplete`, `stale`, `conflicting`, `unavailable`).
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks emails, UPI handles, phone numbers, Aadhaar/PAN/UDID/card IDs, notice references, OTPs, precise location markers (coordinates, house/flat/door numbers, pincodes), and personal disability-status disclosures while keeping infrastructure descriptions readable.
  - `schema.js` — Strict calendar ISO date validation, official source validator, provider record validator, public barrier report inline validator (rejects precise location markers in broad-area input), and full dataset validator.
  - `engine.js` — Pure freshness SLA logic (`>7d` provider notices, `>30/90/180d` official source SLAs with stale-source propagation), missing-accessibility gap reporting, multi-facet filtering, sorting, text-first brief generation, minimal checklist summary template, and local-only redacted barrier packet builder (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`).
  - `AccessibleEmergencyTransportDirectory.jsx` — Responsive, plain-language, keyboard-accessible tabbed directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Scoped, low-bandwidth `.aetd-*` styles supporting light/dark CSS vars, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile stacking, and `@media print`.

## Official Sources, Ownership & Verification Dates
| Source | Owner | Jurisdiction | URL | Last Verified | SLA |
| --- | --- | --- | --- | --- | --- |
| National Disaster Management Authority (NDMA) | NDMA, Government of India | National (India) | `https://ndma.gov.in/` | 2026-12-27 | 180d |
| SACHET — Common Alerting Protocol (CAP) Portal | NDMA / SDMAs | National (India) | `https://sachet.ndma.gov.in/` | 2026-12-27 | 30d |
| MHA Disaster Management Division (NDM India) | Ministry of Home Affairs | National (India) | `https://ndmindia.mha.gov.in/` | 2026-12-27 | 180d |
| National Disaster Response Force (NDRF) | NDRF, MHA | National (India) | `https://ndrf.gov.in/` | 2026-12-27 | 180d |
| DEPwD — Creation of Barrier-Free Environment | DEPwD (MSJE) | National (India) | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-27 | 180d |
| DEPwD Main Portal | DEPwD (MSJE) | National (India) | `https://disabilityaffairs.gov.in/` | 2026-12-27 | 180d |
| Odisha SDMA (OSDMA) — Emergency Contacts | OSDMA | State — Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-27 | 90d |
| Odisha SDMA (OSDMA) — Shelter Locations | OSDMA | State — Odisha | `https://www.osdma.org/shelter-locations/` | 2026-12-27 | 90d |
| Kerala SDMA (KSDMA) | KSDMA | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-27 | 90d |
| Assam SDMA (ASDMA) | ASDMA | State — Assam | `https://asdma.assam.gov.in/` | 2026-12-27 | 90d |
| National Portal of India — States & UTs | NIC | National (India) | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-27 | 180d |
| CPGRAMS — Public Grievance Portal | DARPG | National (India) | `https://pgportal.gov.in/` | 2026-12-27 | 180d |
| Archived Inclusive Evacuation Reference (Stale Demo) | NDMA (demo stale entry) | National (India) | `https://ndma.gov.in/` | 2026-03-10 | 180d |

## Source Ownership & Update Process
1. **Official reference owners:** Government ministries, NDMA, DEPwD, NIC, and State Disaster Management Authorities own the authoritative advisories, contacts, and operational notices.
2. **Maintainer review cadence:** Civic Help Setu contributors re-verify linked URLs, jurisdictions, and `lastVerifiedAt` dates before each SLA window expires (30 days for alert portals, 90 days for state SDMA portals, 180 days for national statutory references, and 7 days for operational transport notices if live feeds are integrated later).
3. **Updating a record:** Edit `catalog.js` only with verified public sources, keep `dataKind` separated (`official_reference` vs `illustrative_demo`), never add personal contact details or unconfirmed local phone numbers, and run the automated dataset integrity tests before opening a PR.
4. **Retiring or correcting a notice:** Mark outdated entries `stale` or `unavailable` rather than silently deleting uncertainty, and link official fallback channels (`112`, `SACHET`, and the relevant SDMA).

## Privacy, Non-Dispatch & Limitations
- **No dispatch or live availability:** Civic Help Setu cannot dispatch vehicles, confirm real-time pickup windows, verify fleet capacity, or guarantee accessibility equipment is deployed on arrival.
- **Data minimization:** Sample listings carry `dataKind: 'illustrative_demo'` and contain no personal data. The public barrier report draft operates in browser memory only (`NOT_SUBMITTED_LOCAL_ONLY`), rejects precise locations in the broad-area field, and automatically strips disability-status disclosures, diagnoses, phone numbers, emails, IDs, notice references, and coordinates from notes.
- **Language limitation:** Interface copy and checklist templates are authored in plain-language English. Regional language tags reflect languages noted on official portals; this tool does not auto-translate emergency instructions.
- **Test scope limitation:** Sample provider records illustrate incomplete accessibility data, stale linked sources, conflicting notices, and unavailable providers without claiming live backend integration.

## Verification Commands
```bash
npx vitest run src/features/accessibleEmergencyTransportDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/accessibleEmergencyTransportDirectory src/learn/routes/accessible-emergency-transport-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/accessibleEmergencyTransportDirectory src/learn/routes/accessible-emergency-transport-directory.js
```
