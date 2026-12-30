# Emergency Debris Clearance & Blocked Access Coordination Hub (`#8057`)

## Architecture & Route Integration
- **Auto-discovered route:** `/learn/emergency-debris-clearance-hub`
  - Registry file: [`src/learn/routes/emergency-debris-clearance-hub.js`](../src/learn/routes/emergency-debris-clearance-hub.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` so shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`) remain untouched.
- **Feature directory:** [`src/features/emergencyDebrisClearanceHub/`](../src/features/emergencyDebrisClearanceHub/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), jurisdiction routing profiles (`Odisha / Balasore`, `Kerala / Wayanad`, `Assam / Kamrup Metropolitan` + national fallback), privacy-safe illustrative scenarios (critical emergency-access, post-fire footpath barrier, multi-agency landslide, stale notice, unavailable upstream source, insufficient location detail, routine maintenance, and rural culvert), 3-tier triage guide, safety steps, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phones, emails/UPI, Aadhaar/PAN/IDs, OTPs, private house/flat numbers, coordinates (including lower-precision pairs and DMS), official ticket references (preserving synthetic `CHS-DEB-XXXX` local IDs), and flags/withholds sensitive operational route wording.
  - `schema.js` — Controlled vocabularies, strict ISO calendar date validation, approximate-location sufficiency assessment (`insufficient` / `coarse` / `sufficient`), evidence metadata validator (no blob upload), official source validator, report record validator, inline intake validator, and full catalog integrity check.
  - `engine.js` — Priority & routine-vs-emergency triage engine, multi-agency ownership router (ULB, PWD, NHAI/MoRTH, DDMA/SDMA, rural roads/panchayat), stale-data & unavailable-source propagation, unsafe DIY clearance instruction detector, local checksummed packet builder, status history transitions, duplicate-corridor detection, filtering/sorting, and printable plain-text brief builder.
  - `storage.js` — Offline-first `localStorage` draft store (`chs_emergency_debris_clearance_reports_v1`) with mandatory pre-save redaction, metadata-only photo references (`storedBlob: false`), and safe in-memory fallback.
  - `ReportIntakePanel.jsx` — Accessible, low-bandwidth intake workflow with live approximate-location feedback, live multi-agency routing preview, sensitive-route/PII redaction notice, unsafe-clearance warning, text/transcript/photo-metadata/URL evidence options, and inline `aria-invalid`/`aria-describedby` errors.
  - `EmergencyDebrisClearanceHub.jsx` — Responsive, keyboard-accessible tabbed hub reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), plus explicit `Stale data` and `Unavailable source` states and a low-bandwidth compact mode toggle.
  - `workspace.css` — Scoped `.edch-*` styling honoring light/dark CSS variables, `:focus-visible`, 44px touch targets, `overflow-wrap: anywhere` URL wrapping, mobile layouts, `prefers-reduced-motion`, and `@media print`.

## Source Ownership & Official References (`dataKind: 'official_reference'`)
| Source | Owner | Jurisdiction | Official URL | Last Verified | SLA |
| --- | --- | --- | --- | --- | --- |
| ERSS — 112 | MHA, Government of India | National | `https://112.gov.in/` | 2026-12-30 | 30d |
| NDMA | NDMA, Government of India | National | `https://ndma.gov.in/` | 2026-12-30 | 180d |
| MHA Disaster Management Division (NDM India) | MHA | National | `https://ndmindia.mha.gov.in/` | 2026-12-30 | 90d |
| SACHET (CAP Alert Portal) | NDMA | National | `https://sachet.ndma.gov.in/` | 2026-12-30 | 30d |
| NDRF | NDRF, MHA | National | `https://ndrf.gov.in/` | 2026-12-30 | 90d |
| NIDM | NIDM, MHA | National | `https://nidm.gov.in/` | 2026-12-30 | 180d |
| MoRTH | MoRTH, Government of India | National | `https://morth.gov.in/` | 2026-12-30 | 180d |
| NHAI | NHAI, MoRTH | National | `https://nhai.gov.in/` | 2026-12-30 | 90d |
| CPWD | CPWD, MoHUA | National | `https://cpwd.gov.in/` | 2026-12-30 | 180d |
| MoHUA | MoHUA, Government of India | National | `https://mohua.gov.in/` | 2026-12-30 | 180d |
| PMGSY Rural Roads Portal (OMMAS) | NRIDA, Ministry of Rural Development | National | `https://www.ommas.nic.in/` | 2026-12-30 | 180d |
| DEPwD Barrier-Free Environment Guidelines | DEPwD | National | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-30 | 180d |
| CPGRAMS Public Grievance Portal | DARPG | National | `https://pgportal.gov.in/` | 2026-12-30 | 180d |
| National Portal — States & UTs | NIC | National | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-30 | 180d |
| Odisha SDMA (OSDMA) — Emergency Contacts | OSDMA | State — Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-30 | 30d |
| Odisha Works Department (PWD) | Works Dept., Govt. of Odisha | State — Odisha | `https://works.odisha.gov.in/` | 2026-12-30 | 90d |
| Odisha H&UD | H&UD Dept., Govt. of Odisha | State — Odisha | `https://urbanodisha.gov.in/` | 2026-12-30 | 90d |
| Kerala SDMA (KSDMA) | KSDMA | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-30 | 30d |
| Kerala PWD | PWD, Govt. of Kerala | State — Kerala | `https://www.pwd.kerala.gov.in/` | 2026-12-30 | 90d |
| Kerala LSGD | LSGD, Govt. of Kerala | State — Kerala | `https://lsgkerala.gov.in/` | 2026-12-30 | 90d |
| Assam SDMA (ASDMA) | ASDMA | State — Assam | `https://asdma.assam.gov.in/` | 2026-12-30 | 30d |
| Assam PWRD | PWRD, Govt. of Assam | State — Assam | `https://pwd.assam.gov.in/` | 2026-12-30 | 90d |
| Assam Dept. of Housing & Urban Affairs | DoHUA, Govt. of Assam | State — Assam | `https://assamurban.in/` | 2026-12-30 | 90d |
| Archived Post-Storm Clearance Checklist (stale demo) | NDMA archive | National | `https://ndma.gov.in/` | 2026-03-10 | 90d |
| District Road Status Bulletin Feed (unavailable demo) | Odisha Works Dept. | State — Odisha | `https://works.odisha.gov.in/` | 2026-12-01 | 30d |

## Update Process & Multi-Agency Governance
1. **Source verification:** Before advancing `lastVerifiedAt` or `HUB_REFERENCE_DATE` in `catalog.js`, verify the HTTPS URL (without query strings or fragments), agency owner, and jurisdiction against the official portal.
2. **Freshness SLAs:** Active blockage reports age after **3 days** and become **stale after 7 days**. Official sources use per-source SLAs (`30d` emergency portals, `90d` operational departments, `180d` statutory/ministry portals). Stale or unavailable linked sources propagate status warnings onto dependent report cards.
3. **Multi-agency routing:** Barriers crossing custodians (e.g., storm drains adjoining state/national highways, post-disaster landslides, or active hazards on municipal streets) assign a lead authority plus explicit coordinating agencies. Unverified road classes or insufficient approximate locations hold reports in `needs_location_detail` / `unverified` while still advising `112` during active danger.
4. **Routine vs. emergency separation:** Non-blocking routine litter/silt is separated from the default emergency coordination board and assigned to the `Routine vs. emergency` view so critical access barriers remain prominent.
5. **Re-run validation:** After catalog or routing edits, run the unit/UI/SSR tests and lint/security checks below.

## Privacy, Sensitive-Route Safeguards & Limitations
- **No sensitive operational routes exposed:** Exact/approximate GPS coordinates, DMS strings, private flat/house numbers, fire/ambulance staging bays, convoy/VIP/tactical routes, radio channels, and restricted rear gates are automatically detected, redacted, and withheld from public summaries.
- **Data minimization:** Sample records contain zero personal data. Photo uploads are never transmitted or stored as blobs/base64 — only sanitized file metadata (`storedBlob: false`) and mandatory alt-text descriptions are retained locally. External portal references are stored masked (`••••XXXX`).
- **Known limitations:**
  - All seeded reports (`dataKind: 'illustrative_demo'`) are illustrative examples and do **not** reflect live road closures, crew dispatch, or clearance status.
  - All user-saved drafts remain browser-local (`NOT_SUBMITTED_LOCAL_ONLY`); Civic Help Setu does not submit reports to government APIs or guarantee clearance timelines.
  - No local helpline phone numbers, emails, or operational schedules are invented; consult the linked official portals or `112` for emergencies.

## Verification Commands
```bash
npx vitest run src/features/emergencyDebrisClearanceHub src/learn/LearnRoutes.test.jsx src/__tests__/officialPortalUrlWrapping.test.js
npx eslint src/features/emergencyDebrisClearanceHub src/learn/routes/emergency-debris-clearance-hub.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyDebrisClearanceHub src/learn/routes/emergency-debris-clearance-hub.js
npm run build
```
