# Emergency Sanitation & Safe Waste Collection Service Directory (`#8058`)

## Architecture & Route Integration
- **Auto-discovered route:** `/learn/emergency-sanitation-waste-directory`
  - Route registry file: [`src/learn/routes/emergency-sanitation-waste-directory.js`](../src/learn/routes/emergency-sanitation-waste-directory.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`, integrating cleanly into site navigation without modifying shared files (`src/App.jsx`, `Navbar.jsx`, or `Services.jsx`).
- **Feature directory:** [`src/features/emergencySanitationWasteDirectory/`](../src/features/emergencySanitationWasteDirectory/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), state/authority profiles (`Odisha / Balasore`, `Kerala / Wayanad`, `Assam / Kamrup Metropolitan`), privacy-safe illustrative listings covering all 4 resource types (emergency sanitation facilities, temporary toilets, waste collection points, hazardous waste reporting channels), routine-vs-hazard triage metadata, strict no-handling safety boundaries, seeded review-queue items, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` to strip HTML/control characters, redact emails/UPI/phones/Aadhaar/PAN/card IDs/OTPs/memo reference codes, mask references (`••••XXXX`), and strip query/fragment parameters from official URLs.
  - `schema.js` — Strict calendar ISO date validation, official source validation (URL, owner, jurisdiction, last-verified date), service record validator (enforcing published-only windows, controlled accessibility vocabulary, and `immediate_hazard` triage on all hazardous waste channels), review submission validator (including duplicate-target and revised-hours checks), and full dataset integrity validator.
  - `engine.js` — Pure domain logic for freshness SLA & stale linked-source propagation, canonical duplicate-location normalization & clustering, changed service-hours diffing, routine-vs-hazard partitioning & local triage helper, unsafe DIY handling instruction detector, filtering/sorting, checksummed local review-queue entry builder, status transitions, and printable plain-text brief builder.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_emergency_sanitation_review_queue_v1`) with mandatory pre-save redaction and safe in-memory fallback.
  - `ReviewQueuePanel.jsx` — Displays detected duplicate clusters, changed service-hours log, filterable review queue (seeded + local browser entries), local status transitions, live PII redaction previews, unsafe-wording guard, and inline `aria-invalid`/`aria-describedby` validation.
  - `EmergencySanitationWasteDirectory.jsx` — Responsive, low-bandwidth, keyboard-accessible tabbed directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), plus explicit stale-data and unavailable-source UI states.
  - `workspace.css` — Scoped `.eswd-*` stylesheet honoring design-system light/dark CSS variables, `:focus-visible`, `overflow-wrap: anywhere` URL wrapping, mobile layouts, `prefers-reduced-motion`, and `@media print`.

## Source Ownership & Official References (`dataKind: 'official_reference'`)
| Source | Owner | Jurisdiction | Official URL | Last Verified | SLA |
| --- | --- | --- | --- | --- | --- |
| National Disaster Management Authority (NDMA) | NDMA, Government of India | National | `https://ndma.gov.in/` | 2026-12-30 | 180d |
| MHA Disaster Management Division (NDM India) | Ministry of Home Affairs | National | `https://ndmindia.mha.gov.in/` | 2026-12-30 | 180d |
| SACHET — Common Alerting Protocol (CAP) Portal | NDMA / SDMAs | National | `https://sachet.ndma.gov.in/` | 2026-12-30 | 30d |
| National Disaster Response Force (NDRF) | NDRF, MHA | National | `https://ndrf.gov.in/` | 2026-12-30 | 180d |
| Swachh Bharat Mission — Urban (SBM-U) | MoHUA | National (ULBs) | `https://sbmurban.org/` | 2026-12-30 | 90d |
| Swachh Bharat Mission — Grameen (SBM-G) | DDWS | National (Rural) | `https://swachhbharatmission.ddws.gov.in/` | 2026-12-30 | 90d |
| CPHEEO SOP — Safe Cleaning of Sewers & Septic Tanks | CPHEEO, MoHUA | National | `https://cpheeo.gov.in/upload/whatsnew/5c0a06f7137beSOP%20for%20cleaning%20of%20Sewers%20%26%20Septic%20Tanks.pdf` | 2026-12-30 | 180d |
| CPCB Hazardous Waste Management Portal | CPCB | National | `https://cpcb.nic.in/hazardous-waste/` | 2026-12-30 | 180d |
| Bio-Medical Waste Management Rules, 2016 | CPCB / MoEF&CC | National | `https://cpcb.nic.in/uploads/projects/bio-medical-waste/bio-medical_waste_management_rules_2016.pdf` | 2026-12-30 | 180d |
| CPCB Directory of SPCBs & PCCs | CPCB | National (State/UT) | `https://cpcb.gov.in/spcbs-pccs` | 2026-12-30 | 90d |
| Ministry of Environment, Forest and Climate Change | MoEF&CC | National | `https://moef.gov.in/` | 2026-12-30 | 180d |
| Ministry of Health and Family Welfare | MoHFW | National | `https://mohfw.gov.in/` | 2026-12-30 | 180d |
| DEPwD — Barrier-Free Environment Guidelines | DEPwD | National | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-30 | 180d |
| Odisha SDMA — Emergency Contacts | OSDMA | State — Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-30 | 30d |
| Odisha State Pollution Control Board | OSPCB | State — Odisha | `https://ospcboard.org/` | 2026-12-30 | 90d |
| Kerala SDMA | KSDMA | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-30 | 30d |
| Kerala State Pollution Control Board | KSPCB | State — Kerala | `https://kspcb.kerala.gov.in/` | 2026-12-30 | 90d |
| Assam SDMA | ASDMA | State — Assam | `https://asdma.assam.gov.in/` | 2026-12-30 | 30d |
| CPGRAMS Public Grievance Portal | DARPG | National | `https://pgportal.gov.in/` | 2026-12-30 | 180d |
| National Portal of India — States & UTs Directory | NIC | National | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-30 | 180d |
| Archived Relief Sanitation Bulletin (stale demo) | NDMA archive | National | `https://ndma.gov.in/` | 2026-03-10 | 90d |

## Update Process & Review Governance
1. **Official source verification:** Maintainers verify every URL, responsible owner, and jurisdiction against the official `.gov.in` / `.nic.in` / statutory agency portal before updating `lastVerifiedAt` in `catalog.js`.
2. **Published-only facility fields:** Service windows, accessibility details (`stepFreeAccess`, `accessibleStall`, `handwashingStation`, `lightingPublished`, `genderSeparated`), and `lastConfirmedAt` are populated only when published by the responsible authority; unpublished values remain `published: false`, `unknown`, or `null`.
3. **Freshness SLAs:** Emergency sanitation listings age after **3 days** and become **stale after 7 days**. Linked official sources use per-source SLAs (`30d` for active alert/emergency portals, `90d` for operational waste portals, `180d` for statutory frameworks). Stale linked sources automatically propagate stale warnings onto dependent listings.
4. **Duplicate & service-hours reconciliation:**
   - Duplicate locations are clustered by canonicalized state, district, ward, and location wording plus explicit `duplicateOfId` references.
   - Changed service hours retain `previousWindowText` and `windowChangedAt` so readers see the diff and do not rely on outdated schedules.
5. **Local review queue triage:** Review entries created in the UI remain browser-local (`NOT_SUBMITTED_LOCAL_ONLY`). Maintainers migrating verified official updates into the repository must cross-check the official notice URL, confirm zero PII and zero unsafe handling wording, and re-run `validateDirectoryDataset` tests.

## Safety, Privacy & Limitations
- **No unsafe handling instructions:** Both catalog content and user-submitted review drafts are checked by `checkForUnsafeHandlingInstructions` to prevent instructions involving touching/moving chemicals, sharps, or medical waste, entering sewers/septic tanks, burning waste, or mixing unknown liquids.
- **Routine vs hazard separation:** Routine municipal/waste upkeep complaints and immediate public-health hazards are strictly separated in both schema (`triageClass`) and UI workflows.
- **Personal data minimization:** Sample records contain zero personal names, phone numbers, email addresses, Aadhaar/PAN IDs, or private addresses. User-entered review drafts are redacted before saving locally, memo references are masked, and URL query/fragment parameters are stripped.
- **Limitations:**
  - All facility listings (`dataKind: 'illustrative_demo'`) are illustrative examples and do **not** reflect live operating status, queue lengths, water pressure, or capacity.
  - Civic Help Setu does **not** invent helpline phone numbers, email addresses, or response-time guarantees; users must consult the linked official agency portals for active contacts.
  - The review queue does not submit reports to government servers or automatically modify published records.

## Verification Commands
```bash
npx vitest run src/features/emergencySanitationWasteDirectory src/learn/LearnRoutes.test.jsx src/__tests__/officialPortalUrlWrapping.test.js
npx eslint src/features/emergencySanitationWasteDirectory src/learn/routes/emergency-sanitation-waste-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencySanitationWasteDirectory src/learn/routes/emergency-sanitation-waste-directory.js
npm run build
```
