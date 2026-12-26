# District Road Safety Audit Recommendation & Corrective Work Follow-up Explorer (#5460)

Route: `/learn/road-safety-audit` (auto-discovered via `src/learn/routes/road-safety-audit.js`).  
Feature directory: `src/features/roadSafetyAudit/`.  
Source review API: `GET /api/road-safety-audit-review` and `POST /api/road-safety-audit-review` (`api/_lib/handlers/road-safety-audit-review.js`).  
Cross-link: `src/pages/RoadSafetyDashboard.jsx` links directly to `/learn/road-safety-audit`.

## Scope and architecture
- **Official source catalog (`catalog.js`)**: Organizes verified public HTTPS government portals by jurisdiction (`IN-NAT`, `MH`, `TN`), responsible authority (`morth`, `nhai`, `eprocure`, `indiacode`, `rti_central`, `cpgrams`, `mh_transport`, `tn_transport`), category, process stage, notice type, publication/effective date (marked unavailable when not explicitly published), last-verified date, and staleness threshold (`staleAfterDays`).
- **Source validation & stale-source warnings**: `indexRecords()` enforces schema completeness, HTTPS-only URLs, credential-free links, host allow-lists per authority, valid ISO dates, chronological ordering (`publishedDate <= effectiveDate <= checked`), duplicate-conflict rejection, and valid `nextStepId` links. `isStaleSource()` and `sourceStatus()` flag stale sources for re-checking.
- **Workflow & channel separation (`workflow.js`)**: Models notices, document dependencies, milestones, status history, acknowledgement reference labels, and neutral follow-up actions while strictly separating:
  1. `official_public` — official published records and notices
  2. `community_observation` — unverified resident observations (never official findings)
  3. `private_note` — local-only preparation notes (excluded from exports by default)
- **Accessible UI (`Explorer.jsx`, `ChecklistPanel.jsx`, `explorer.css`)**: Includes loading, empty, error, and unavailable-source states (HTTP `503`, offline, and unsupported jurisdiction), keyboard-accessible controls with `:focus-visible`, live regions (`role="status"`, `role="alert"`), responsive grid layout, and print styles hiding controls and unreviewed drafts.
- **Source correction & review route (`api/_lib/handlers/road-safety-audit-review.js`)**:
  - `GET` reads review status from Firestore collection `roadSafetyAuditSourceReviews`, returning `503` when storage is unavailable.
  - `POST` validates allowed fields (`id`, `action`, `reason`, `revision`), enforces rate limiting (`429`), restricts citizen reports to fixed reason categories, verifies admin actor auth (`401`) and jurisdiction scope (`403`) for review decisions (`approve`, `reject`, `revise`, `retire`), enforces optimistic revision concurrency (`409`), and appends immutable audit records under `events/{revision}`.

## Privacy and reliability guardrails
- Never requests passwords, OTPs, full identity numbers, vehicle registration plates, phone numbers, emails, or crash-victim details.
- Client-side validation (`checkSensitiveText`, `validateAckRef`, `validateDraft`) rejects sensitive inputs using both pattern checks and `inspectStringForPII()`.
- Never invents contacts, fees, deadlines, eligibility criteria, or outcomes.
- Default text and JSON exports omit private user notes unless explicitly opted in, and require an explicit review confirmation checkbox before downloading or printing.

## Official sources cited (verified 2026-12-25)
- `https://morth.nic.in/` — MoRTH Road Safety Audit Guidelines & Blackspot Circulars
- `https://morth.nic.in/road-accident-in-india` — MoRTH Road Accidents in India Publications
- `https://parivahan.gov.in/` — Parivahan Sewa / Aggregate Road-Safety Reporting Framework
- `https://nhai.gov.in/` — NHAI Highway Safety & Blackspot Rectification Portal
- `https://eprocure.gov.in/` — Central Public Procurement Portal (eProcure)
- `https://indiacode.gov.in/` — India Code (Motor Vehicles Act, 1988 & RTI Act, 2005)
- `https://rtionline.gov.in/` — Central RTI Online Portal
- `https://pgportal.gov.in/` — CPGRAMS Public Grievance Redressal & Status Portal
- `https://transport.maharashtra.gov.in/` — Maharashtra Motor Vehicles Department Portal
- `https://tnsta.gov.in/` — Tamil Nadu State Transport Authority Portal

## Tests
- `src/features/roadSafetyAudit/catalog.test.js`
- `src/features/roadSafetyAudit/workflow.test.js`
- `src/features/roadSafetyAudit/reviews.test.js`
- `src/features/roadSafetyAudit/Explorer.test.jsx`

## Limits
This explorer organizes authoritative public links and local resident checklists. It does not submit enquiries, perform road-safety engineering inspections, or certify remedial-work completion.
