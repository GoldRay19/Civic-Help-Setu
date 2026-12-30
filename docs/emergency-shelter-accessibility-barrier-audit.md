# Emergency Shelter Accessibility Barrier Audit & Escalation Workflow (`#8052`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/emergency-shelter-accessibility-barrier-audit`
  - Registry file: [`src/learn/routes/emergency-shelter-accessibility-barrier-audit.js`](../src/learn/routes/emergency-shelter-accessibility-barrier-audit.js) (auto-loaded by `src/learn/LearnRoutes.jsx`; shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/emergencyShelterAccessibilityBarrierAudit/`](../src/features/emergencyShelterAccessibilityBarrierAudit/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), state routing profiles (`Odisha / Balasore`, `Kerala / Wayanad`, `Assam / Kamrup Metropolitan`), barrier taxonomy, evidence privacy rules, plain-language glossary, illustrative designated shelters, and seed audit reports covering single self-reports, duplicate clusters, contradictory reports, stale data, and unavailable sources.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phones, emails/UPI, Aadhaar/PAN, UDID/card IDs, OTPs, reference/docket IDs, decimal and DMS coordinates, and exact flat/house/door numbers; exposes `applyApproximateLocation`, `maskReferenceId`, and `safeOfficialUrl`.
  - `schema.js` — Strict calendar ISO date validation, official source/shelter/report schema validators, inline draft form validator, follow-up update validator, and full dataset validator.
  - `engine.js` — Pure domain engine: freshness checks (`>7d` emergency reports, `>180d` policy sources), duplicate report clustering (`tokenJaccardSimilarity`), contradictory report detection, strict barrier verification separation (`official_authority_inspection` vs `unverified_report`), escalation routing without invented contacts/timelines, local-only reference generation (`LOCAL-ESAB-*`), and checksum-tagged packet builder (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`, `certifiedAccessible: false`).
  - `storage.js` — Offline-first `localStorage` persistence with mandatory pre-save redaction, approximate-location enforcement, follow-up log storage, and in-memory fallback.
  - `AuditReportForm.jsx` — Accessible barrier documentation form with approximate-location controls, live PII redaction notice, live duplicate/contradiction preview, evidence privacy checklist, inline `aria-invalid`/`aria-describedby` errors, and copyable plain-text packet.
  - `FollowUpTracker.jsx` — Local-only follow-up tracker supporting status updates, redacted history notes, masked external portal references (`••••1234`), search/filtering, and delete/clear controls.
  - `EmergencyShelterAccessibilityBarrierAudit.jsx` — Responsive, keyboard-accessible tabbed workspace reusing `StandardPageHeader` and `LoadingState` / `EmptyState` / `ErrorState` from `AsyncStatePanel.jsx`.
  - `workspace.css` — Low-bandwidth, scoped `.esab-*` stylesheet with light/dark CSS vars, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layout, and `@media print`.

## Verification & Non-Certification Policy
- **Unverified reports stay separate from confirmed facts:** Official inspection records (`sourceKind: 'official_authority_inspection'`) and unverified citizen/volunteer reports (`sourceKind: 'unverified_report'`) are rendered in separate panels.
- **No certification from a single self-report:** Even a `no_barrier_observed` or `barrier_resolved` self-report sets `certifiedAccessible: false` and states why independent authority inspection is required.
- **Duplicate clustering:** Very similar reports for the same shelter, barrier category, and claim type (even when entered with different approximate-location precision bands) are grouped into a duplicate cluster so repeated submissions do not inflate independent counts.
- **Contradictory reports:** Opposing claims (`barrier_present` / `barrier_worsened` vs `barrier_resolved` / `no_barrier_observed`) on the same shelter and barrier are flagged `contradictory`, both claims remain visible, and escalation requests dated on-site authority verification.

## Official Sources, Ownership & Last-Verified Dates
| Source | Jurisdiction | Owner | URL | Last Verified | SLA |
| --- | --- | --- | --- | --- | --- |
| National Disaster Management Authority (NDMA) | National | NDMA (MHA) | `https://ndma.gov.in/` | 2026-12-27 | 180d |
| MHA Disaster Management Division (NDM India) | National | Ministry of Home Affairs | `https://ndmindia.mha.gov.in/` | 2026-12-27 | 180d |
| SACHET — Common Alerting Protocol (CAP) Portal | National | NDMA / State SDMAs | `https://sachet.ndma.gov.in/` | 2026-12-27 | 30d |
| DEPwD — Creation of Barrier-Free Environment | National | DEPwD (MSJE) | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-27 | 180d |
| DEPwD Official Portal (Disability Affairs) | National | DEPwD | `https://disabilityaffairs.gov.in/` | 2026-12-27 | 180d |
| Odisha SDMA (OSDMA) — Shelter Locations | State — Odisha | OSDMA | `https://www.osdma.org/shelter-locations/` | 2026-12-27 | 180d |
| Kerala SDMA (KSDMA) | State — Kerala | KSDMA | `https://sdma.kerala.gov.in/` | 2026-12-27 | 180d |
| Assam SDMA (ASDMA) | State — Assam | ASDMA | `https://asdma.assam.gov.in/` | 2026-12-27 | 180d |
| Odisha Jana Sunani Grievance Portal | State — Odisha | Government of Odisha | `https://janasunani.odisha.gov.in/` | 2026-12-27 | 180d |
| CPGRAMS Public Grievance Portal | National | DARPG, Government of India | `https://pgportal.gov.in/` | 2026-12-27 | 180d |
| RTI Online Portal | National | DoPT, Government of India | `https://rtionline.gov.in/` | 2026-12-27 | 180d |
| National Portal of India — States & UTs | National | NIC | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-27 | 180d |
| Archived Relief Shelter Accessibility Checklist (stale demo) | National | NDMA (archived snapshot) | `https://ndma.gov.in/` | 2026-03-15 | 180d |
| Illustrative District Shelter Status Feed (unavailable demo) | District (demo) | DDMA | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-10 | 7d |

## Source Ownership & Update Process
1. **Official URL maintenance:** Only curated HTTPS government or statutory authority domains are added to `OFFICIAL_SOURCES`. Query strings and fragments are stripped via `safeOfficialUrl`.
2. **Periodic review:** Re-verify URLs, jurisdictions, and policy scope before each source's `freshnessSlaDays` window expires (`30d` for active alert portals, `180d` for statutory references, `7d` for emergency audit snapshots). Update `lastVerifiedAt` only after checking the official page directly.
3. **Stale & unavailable handling:** Sources past their SLA render as stale; unreachable feeds must be marked `status: 'unavailable'` with official fallback portals rather than removing records silently or guessing availability.
4. **Pull request validation:** Run `validateAuditDataset` tests whenever catalog entries change.

## Privacy Safeguards & Limitations
- All shelter entries and seed reports are marked `illustrative_demo` or `official_authority_inspection` (demo) and contain zero resident names, phone numbers, emails, Aadhaar/UDID IDs, or private residential addresses.
- **Not a live submission or certification service:** Civic Help Setu does not transmit audit packets to government servers, assign official complaint docket numbers, publish real-time shelter occupancy, guarantee authority response timelines, or certify shelter accessibility.
- **Related directories:** [District Emergency Shelter Directory](./district-emergency-shelter-directory.md) and `/learn/disaster-shelter-accessibility-directory`.

## Verification Commands
```bash
npx vitest run src/features/emergencyShelterAccessibilityBarrierAudit src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyShelterAccessibilityBarrierAudit src/learn/routes/emergency-shelter-accessibility-barrier-audit.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyShelterAccessibilityBarrierAudit src/learn/routes/emergency-shelter-accessibility-barrier-audit.js
```
