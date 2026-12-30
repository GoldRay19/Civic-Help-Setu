# Public Hospital Emergency Service Disruption & Alternate Facility Notice Directory (`#8054`)

## Route & Architecture
- **Auto-discovered route:** `/learn/public-hospital-emergency-disruption-directory`
  - Registry file: [`src/learn/routes/public-hospital-emergency-disruption-directory.js`](../src/learn/routes/public-hospital-emergency-disruption-directory.js) (loaded automatically by `src/learn/LearnRoutes.jsx` without modifying shared navigation files).
- **Feature directory:** [`src/features/publicHospitalEmergencyDisruptionDirectory/`](../src/features/publicHospitalEmergencyDisruptionDirectory/)
  - `catalog.js` — Official government health sources (`dataKind: 'official_reference'`), verified national emergency escalation numbers (`112`, `108`, `102`, `104` with scope limitations), privacy-safe illustrative disruption notices (`dataKind: 'illustrative_demo'`), verification steps, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks personal and health identifiers (`ABHA`, `PMJAY`, `UHID`, `MRN`, phones, emails, Aadhaar, PAN, OTPs), strips URL query/fragment params, and validates `tel:` links.
  - `schema.js` — Strict ISO date/timestamp validators, official source and disruption notice validators, conflict and broken-link checks, forbidden live-availability field rejection (`bedsAvailable`, `doctorCount`, `medicineStock`, `ambulanceCount`, etc.), and inline flag-draft validation.
  - `engine.js` — Pure 48-hour emergency notice freshness evaluation, stale-closure detection, stale linked-source propagation, official link health validation (`ok` / `broken` / `unavailable` / `missing` / `unsafe`) with fallback routing, filtering, severity-first sorting, printable plain-text brief builder, and checksum-tagged local-only flag packets.
  - `NoticeFlagForm.jsx` — Offline, privacy-redacted local draft form (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`); nothing is uploaded or stored on a server.
  - `PublicHospitalEmergencyDisruptionDirectory.jsx` — Responsive, keyboard-accessible, low-bandwidth directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) plus explicit unavailable-source and stale-data UI states.
  - `workspace.css` — Scoped `.phed-*` styles supporting light/dark CSS variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layouts, and `@media print`.

## Official Sources & Ownership (`dataKind: 'official_reference'`)
| Source | Owner | Jurisdiction | Official URL | Last Verified |
| --- | --- | --- | --- | --- |
| Ministry of Health & Family Welfare (MoHFW) | Government of India — MoHFW | National | `https://mohfw.gov.in/` | 2026-12-30 |
| National Health Mission (NHM) | MoHFW — National Health Mission | National | `https://nhm.gov.in/` | 2026-12-30 |
| Clinical Establishments Act Portal | MoHFW — National Council for Clinical Establishments | National | `https://www.clinicalestablishments.gov.in/` | 2026-12-28 |
| Maharashtra Public Health Department (Arogya) | Public Health Department, Government of Maharashtra | State — Maharashtra | `https://arogya.maharashtra.gov.in/` | 2026-12-30 |
| Kerala Directorate of Health Services (DHS) | Directorate of Health Services, Government of Kerala | State — Kerala | `https://dhs.kerala.gov.in/` | 2026-12-30 |
| Odisha Health & Family Welfare Department | Health & Family Welfare Department, Government of Odisha | State — Odisha | `https://health.odisha.gov.in/` | 2026-12-30 |
| NCT of Delhi — Health & Family Welfare Department | Department of Health & Family Welfare, GNCTD | Union Territory — Delhi | `https://health.delhi.gov.in/` | 2026-12-30 |
| SACHET — NDMA Common Alerting Protocol Portal | National Disaster Management Authority (NDMA) | National | `https://sachet.ndma.gov.in/` | 2026-12-29 |
| CPGRAMS Public Grievance Portal | DARPG, Government of India | National | `https://pgportal.gov.in/` | 2026-12-28 |
| National Human Rights Commission (NHRC) | National Human Rights Commission, India | National | `https://nhrc.nic.in/` | 2026-12-27 |
| Archived Emergency Referral Circular Index (stale demo) | Government of India — MoHFW (archived snapshot) | National | `https://mohfw.gov.in/` | 2026-03-10 |

## Update Process & Review SLA
1. **Emergency disruption notices (`48h` SLA):** Maintainers verify each active notice against the issuing authority's official portal before updating `publishedAt`, `lastVerifiedAt`, and `linkStatus`. Notices older than 24 hours are labeled `Aging`; notices older than 48 hours are flagged `Stale` (with a stronger warning on `temporary_closure` records).
2. **Parent portal sources (`30d` state / `90d` national SLA):** Re-check each official `.gov.in`/`.nic.in` link, confirm jurisdiction and owning authority, and update `lastVerifiedAt`.
3. **Conflicting notices:** Retain both claims side-by-side in `referralConflicts` with issuing authorities and timestamps until one reconciled order is published.
4. **Broken or unreachable official links:** Set `linkStatus: 'broken'` or `'unavailable'` and provide a verified `fallbackSourceId`. The UI suppresses the broken anchor and renders only the verified fallback link.
5. **Superseding notices:** Never silently delete an active closure notice; mark the old record `status: 'superseded'` and link `supersededById`.

## Limitations & Safety Safeguards
- **Never infers live availability:** This directory does not track, predict, or infer bed occupancy, on-duty doctors, medicine stock, or ambulance availability. Schema validation rejects forbidden availability fields.
- **No invented contacts or timelines:** Only verified national emergency numbers (`112`, `108`, `102`, `104` with state-level caveats) and official government URLs are included. Reopening review windows are never guessed.
- **Illustrative sample notices:** Sample disruption records use generic district facility descriptions (`dataKind: 'illustrative_demo'`) and do not represent live hospital operating status.
- **Privacy minimization:** Flag drafts run solely in the browser (`NOT_SUBMITTED_LOCAL_ONLY`) with automatic redaction of phones, emails, Aadhaar, PAN, OTPs, and health IDs (`ABHA`, `PMJAY`, `UHID`, `MRN`).

## Verification Commands
```bash
npx vitest run src/features/publicHospitalEmergencyDisruptionDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicHospitalEmergencyDisruptionDirectory src/learn/routes/public-hospital-emergency-disruption-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicHospitalEmergencyDisruptionDirectory src/learn/routes/public-hospital-emergency-disruption-directory.js
npm run build
```
