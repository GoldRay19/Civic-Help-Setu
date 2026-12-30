# School Emergency Reunification & Guardian Procedure Guide (`#8053`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/school-emergency-reunification-guide`
  - Registry file: [`src/learn/routes/school-emergency-reunification-guide.js`](../src/learn/routes/school-emergency-reunification-guide.js) (auto-loaded by `src/learn/LearnRoutes.jsx` and listed on `/learn` without modifying `src/App.jsx` or `Navbar.jsx`).
- **Feature directory:** [`src/features/schoolEmergencyReunificationGuide/`](../src/features/schoolEmergencyReunificationGuide/)
  - `catalog.js` — Official statutory/education sources (`dataKind: 'official_reference'`), district profiles (`Odisha / Balasore`, `Kerala / Wayanad`, `Maharashtra / Pune`), illustrative school/district procedure records (`verified`, `conflicting`, `stale`, `incomplete`, `unavailable`), printable checklists, plain-language glossary, and limitations.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks child/guardian labeled names, student/school/roll/APAAR/UDISE IDs, phone numbers, Aadhaar, emails/UPI, OTPs, and circular reference codes (`DEO-`, `BEO-`, `CIRC-`, etc.).
  - `schema.js` — Strict calendar ISO date validation, official source validation (including `availability`), procedure record validation, education-authority review form inline validation, and full dataset validation.
  - `engine.js` — Pure freshness logic (`>30d` procedure circulars, `>60d` contact verification, `>180d` statutory frameworks), explicit AND automatic school-vs-district conflict detection, unavailable-source propagation, filtering/sorting, printable plain-text checklist export, and checksum-tagged local review packet builder (`LOCAL_DRAFT_NOT_SUBMITTED`).
  - `storage.js` — Offline-first `localStorage` for redacted review drafts and boolean-only checklist tick marks, with safe in-memory fallback.
  - `SourceReviewWorkflow.jsx` — Accessible local-only education-authority source review workflow with live personal-data detection/redaction preview, masked circular references, inline `aria-invalid`/`aria-describedby` errors, and official portal hand-off links.
  - `SchoolEmergencyReunificationGuide.jsx` — Responsive, low-bandwidth, keyboard-accessible tabbed guide reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), with explicit General Preparation vs Live Incident mode switching.
  - `workspace.css` — Scoped `.serg-*` styles with light/dark theme variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layout, and `@media print` rules.

## Official Sources (`dataKind: 'official_reference'`)
| Source | Jurisdiction | URL | Last Verified |
| --- | --- | --- | --- |
| NDMA | National (India) | `https://www.ndma.gov.in/` | 2026-12-30 |
| NDMA School Safety Policy Guidelines (PDF) | National (India) | `https://www.ndma.gov.in/images/guidelines/School-Safety-Policy.pdf` | 2026-12-30 |
| SACHET — CAP Official Alert Portal | National (India) | `https://sachet.ndma.gov.in/` | 2026-12-30 |
| Emergency Response Support System (112) | National (India) | `https://112.gov.in/` | 2026-12-30 |
| Dept. of School Education & Literacy (MoE) | National (India) | `https://dsel.education.gov.in/` | 2026-12-30 |
| National Commission for Protection of Child Rights | National (India) | `https://ncpcr.gov.in/` | 2026-12-30 |
| Mission Vatsalya (Child Welfare / CWC) | National (India) | `https://missionvatsalya.wcd.gov.in/` | 2026-12-30 |
| CBSE | National — Affiliated Schools | `https://www.cbse.gov.in/` | 2026-12-30 |
| Odisha SDMA (OSDMA) | State — Odisha | `https://www.osdma.org/` | 2026-12-30 |
| Kerala SDMA (KSDMA) | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-30 |
| Government of Maharashtra Portal | State — Maharashtra | `https://www.maharashtra.gov.in/` | 2026-12-30 |
| SCERT Maharashtra (MAA) | State — Maharashtra | `https://www.maa.ac.in/` | 2026-12-30 |

## Source Ownership & Update Process
- **Authoritative owners:** Statutory and disaster frameworks are owned by their respective ministries/authorities (NDMA, MoE, NCPCR, MWCD/Mission Vatsalya, CBSE, and state SDMAs / education departments). School- and district-level appendices are owned by the relevant District Education Officer (DEO/DDE), District Emergency Operations Centre (DEOC), and School Management Committee / Headmaster.
- **Repository maintainers:** `Civic Help Setu Education Safety Maintainers` perform periodic community link/date reviews (non-government; does not supersede official orders).
- **Review cadence:**
  - Reunification procedure circulars: every **30 days** (`staleProcedureDays: 30`).
  - Reunification desk/contact channel verification: every **60 days** (`staleContactDays: 60`).
  - National/state statutory frameworks: every **180 days** (`staleFrameworkDays: 180`).
- **Update & conflict resolution workflow:**
  1. Flag outdated contacts, school-vs-district conflicts, missing safeguarding rules, or unreachable circular links via the **Source Review Workflow** tab (generates a redacted local packet tagged `LOCAL_DRAFT_NOT_SUBMITTED`).
  2. Verify the signed official circular or written confirmation directly from the school/DEO/SDMA authority.
  3. Update `catalog.js` with the verified `url`, `jurisdiction`, `lastVerifiedAt`, `contactLastVerifiedAt`, and `availability`, then run the automated test and lint checks below.

## Privacy Guarantees & Limitations
- **No public student lookup.** No student rosters, photos, roll numbers, or school locations of individual children are published.
- **No child or guardian personal data collected.** Forms strip and warn on child/guardian labeled names, student/school/APAAR/UDISE IDs, phone numbers, Aadhaar, emails, and circular reference codes before local storage.
- **No invented contacts or timelines.** Missing desk numbers, pickup windows, and safeguarding rules are explicitly marked unavailable or unconfirmed.
- **No automated government submission.** Review drafts remain strictly in browser storage (or memory fallback) and must be shared through official channels manually.
- **General preparation vs live incident instructions:** During an active emergency, only live orders from official authorities (SACHET, 112, DEOC, police, and pre-registered school alerts) govern movement and pickup.

## Verification Commands
```bash
npx vitest run src/features/schoolEmergencyReunificationGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/schoolEmergencyReunificationGuide src/learn/routes/school-emergency-reunification-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/schoolEmergencyReunificationGuide src/learn/routes/school-emergency-reunification-guide.js
```
