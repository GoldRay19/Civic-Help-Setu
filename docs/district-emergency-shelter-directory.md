# District Emergency Shelter Accessibility, Pet Policy & Essential Facility Status Directory (`#6486`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/district-emergency-shelter-directory`
  - Registry file: [`src/learn/routes/district-emergency-shelter-directory.js`](../src/learn/routes/district-emergency-shelter-directory.js) (auto-loaded by `src/learn/LearnRoutes.jsx` so shared files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched with zero merge conflicts).
- **Feature directory:** [`src/features/districtEmergencyShelterDirectory/`](../src/features/districtEmergencyShelterDirectory/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), state/district/department profiles (`Odisha / Balasore`, `Kerala / Wayanad`, `Assam / Kamrup Metropolitan`), privacy-safe illustrative shelter records (`verified`, `stale`, `conflicting`, `incomplete`, `unavailable`, `superseded`), citizen 5-step guide, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phones, emails/UPI, Aadhaar/PAN, UDID/card IDs, OTPs, and notice reference codes (`DDMA-`, `SHL-`, `CORR-`, etc.) before local save/export.
  - `schema.js` — Strict calendar ISO date validation, official source validator, shelter record validator, correction draft inline validator, and full dataset integrity validator.
  - `engine.js` — Pure freshness SLA logic (`>7d` facility notices, `>180d` statutory references, stale linked-source propagation), multi-facet filtering, sorting, authority routing, gap summary, printable plain-text brief, and checksum-tagged local correction packet builder (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`).
  - `storage.js` — Offline-first `localStorage` draft storage with mandatory pre-save redaction and safe in-memory fallback.
  - `CorrectionWorkflow.jsx` — Accessible local-only authority correction draft builder with live PII redaction previews, masked reference codes, inline `aria-invalid`/`aria-describedby` errors, and official portal hand-off links.
  - `DistrictEmergencyShelterDirectory.jsx` — Responsive, keyboard-accessible tabbed directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Scoped `.desd-*` styling supporting light/dark CSS vars, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layouts, and `@media print`.

## Public Emergency Shelter Status Confirmation Workflow (`#8010`)

- The new `Status & Confirmation` tab is part of the existing Learn directory route. It records an opening state, an authority-reported broad space band, service categories, accessibility provisions, source title and official URL, confirmation timestamp, six-hour expiry, and an append-only local status history.
- A community report is always `unverified` and hidden from the current-status preview. An assigned source owner can publish a verified confirmation against an official source or reject the report. The workflow records only a public facility name, district, status bands, and service/accessibility states; it never asks for resident counts, contact details, gate codes, stock quantities, or identifying reporter details.
- Publishing requires the signed-in Clerk role to be `admin` and trusted `publicMetadata` assignments for both the authority and jurisdiction. Example metadata: `shelterAuthorityIds: ["sdma-ddma"]` and `shelterJurisdictions: ["odisha:balasore"]`. The page has no self-assignment control. The Clerk administrator must provision those values after confirming the account’s source-owner role.
- Duplicate candidates match a normalized public facility name, state, and district. If multiple official records match, the source owner must select a canonical record. Records are not automatically merged or deleted.
- Current status is withheld when a confirmation is expired, conflicting, future-dated, or otherwise invalid. Expired details remain in the clearly labelled status history and the interface directs residents to official fallback links. Opening and capacity are reported bands only; visits and user traffic are never used to estimate occupancy.
- **Known limitation:** this repository has no shared shelter publication API. Workflow state and audit events are saved to this browser only and are not visible to other residents or devices. They are a local preview, not a live public bulletin, and browser-local logs are not tamper-proof. Shared public publication requires an authority-backed server/API and server-side enforcement of Clerk identity and scope.

## Official Government & Statutory Sources (`dataKind: 'official_reference'`)
| Source | Jurisdiction | URL | Last Verified |
| --- | --- | --- | --- |
| National Disaster Management Authority (NDMA) | National | `https://ndma.gov.in/` | 2026-12-27 |
| MHA Disaster Management Division (NDM India) | National | `https://ndmindia.mha.gov.in/` | 2026-12-27 |
| SACHET — Common Alerting Protocol (CAP) Portal | National | `https://sachet.ndma.gov.in/` | 2026-12-27 |
| National Disaster Response Force (NDRF) | National | `https://ndrf.gov.in/` | 2026-12-27 |
| DEPwD — Barrier-Free Environment | National | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-27 |
| Animal Welfare Board of India (AWBI) | National | `https://awbi.gov.in/` | 2026-12-27 |
| Dept. of Animal Husbandry & Dairying (DAHD) | National | `https://dahd.gov.in/` | 2026-12-27 |
| Odisha SDMA (OSDMA) — Shelter Locations | State — Odisha | `https://www.osdma.org/shelter-locations/` | 2026-12-27 |
| Odisha SDMA (OSDMA) — Emergency Contacts | State — Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-27 |
| Kerala SDMA (KSDMA) | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-27 |
| Assam SDMA (ASDMA) | State — Assam | `https://asdma.assam.gov.in/` | 2026-12-27 |
| CPGRAMS Public Grievance Portal | National | `https://pgportal.gov.in/` | 2026-12-27 |
| National Portal of India — States & UTs | National | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-27 |
| Archived Relief Camp Checklist Reference (stale demo) | National | `https://ndma.gov.in/` | 2026-03-15 |

## Privacy & Scope Safeguards
- All sample shelters use generic ward-level descriptions (`dataKind: 'illustrative_demo'`) and contain zero personal names, phones, emails, Aadhaar/PAN IDs, or private resident addresses.
- **No false submission or live-status claim:** Civic Help Setu does not transmit correction drafts to government servers, independently verify an authority owner’s credentials, certify shelter readiness, or confirm live bed occupancy. Authority status entries in this workflow remain browser-local previews.
- Emergency life-safety shelter entry is explicitly noted as never requiring ID documents.

## Verification Commands
```bash
npx vitest run src/features/districtEmergencyShelterDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtEmergencyShelterDirectory src/learn/routes/district-emergency-shelter-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtEmergencyShelterDirectory src/learn/routes/district-emergency-shelter-directory.js
```
