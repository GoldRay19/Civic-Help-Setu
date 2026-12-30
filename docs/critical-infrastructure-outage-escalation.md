# Critical Public Infrastructure Emergency Outage Escalation Planner (`#8048`)

## Route & Architecture
- **Auto-discovered route:** `/learn/critical-infrastructure-outage-escalation`
  - Route registry: [`src/learn/routes/critical-infrastructure-outage-escalation.js`](../src/learn/routes/critical-infrastructure-outage-escalation.js) (auto-loaded by `src/learn/LearnRoutes.jsx`; zero edits required to `src/App.jsx`, navigation bars, or shared registries).
- **Feature directory:** [`src/features/criticalInfrastructureOutageEscalation/`](../src/features/criticalInfrastructureOutageEscalation/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), four infrastructure categories (`evacuation_street_lighting`, `relief_site_toilets`, `emergency_access_ramps`, `relief_backup_power_water`), authority tiers (`municipal`, `utility`, `district`), illustrative jurisdiction records (`verified`, `incomplete`, `stale`, `unavailable`), and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phones, emails, UPI handles, Aadhaar/PAN, OTPs, coordinates, consumer/card IDs, and raw complaint references (`••••XXXX`) before saving or exporting.
  - `schema.js` — Strict calendar ISO date validation, official source validation (rejects unverified entries carrying a timeline label), missing-field checks for incomplete jurisdiction records, inline outage draft validation, and full dataset integrity validation.
  - `engine.js` — Pure freshness evaluator (`>180d` statutory/portal references, `>7d` operational snapshots, unavailable feeds), authority & cross-agency handoff router, incomplete-jurisdiction safe fallback router, official-timeline-only guard, duplicate report detector (`72h` window + normalized location overlap or masked ref suffix), checklist progress helper, checksum-tagged local packet builder (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`), and printable plain-text brief generator.
  - `storage.js` — Offline-first `localStorage` tracking store (`chs_infra_outage_reports_v1`) with mandatory pre-save redaction and in-memory fallback.
  - `ReportTrackerPanel.jsx` — Safe evidence checklist, accessible draft form (`aria-invalid`/`aria-describedby`), live PII redaction preview, duplicate-report linking warning, printable brief copy, status updates, and clear-all control.
  - `CriticalInfrastructureOutageEscalation.jsx` — Low-bandwidth, keyboard-accessible tabbed workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) with view/failure-state previews (`Normal`, `Loading`, `Stale-data`, `Unavailable source`, `Error`).
  - `workspace.css` — Scoped `.cioe-*` lightweight styling supporting light/dark CSS tokens, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layouts, and `@media print`.

## Official Sources & Timelines (`dataKind: 'official_reference'`)
| Source | Jurisdiction | URL | Last Verified | Verified Timeline Policy |
| --- | --- | --- | --- | --- |
| NDMA | National (India) | `https://ndma.gov.in/` | 2026-12-30 | DM Act Sec. 12 minimum relief standards; no single national fixture repair-hour SLA. |
| MHA NDM India | National (India) | `https://ndmindia.mha.gov.in/` | 2026-12-30 | Advisories and coordination; no fixture-level SLA. |
| SACHET CAP Portal | National (India) | `https://sachet.ndma.gov.in/` | 2026-12-30 | Emergency alerting portal; not a repair ticket SLA. |
| Ministry of Power (Electricity Rights of Consumers Rules, 2020) | National (SERC sets hours) | `https://powermin.gov.in/` | 2026-12-30 | Mandates outage intimation + estimated restoration time; exact hours are state-specific (SERC). |
| DEPwD — Barrier-Free Environment | National (India) | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-30 | RPwD Act 2016 Sec. 40/44/45 barrier-free mandates; no national emergency repair-hour SLA published centrally here. |
| India Code | National (India) | `https://www.indiacode.nic.in/` | 2026-12-30 | Statutory text lookup. |
| Swachh Bharat Mission — Urban | National — ULBs | `https://sbmurban.org/` | 2026-12-30 | Municipal O&M timelines depend on local ULB citizen charter/contracts. |
| CPGRAMS (DARPG) | National (India) | `https://pgportal.gov.in/` | 2026-12-30 | **Verified administrative ceiling only:** up to 21 days for grievance redressal (30 days appeal disposal) — NOT an emergency outage SLA. |
| National Portal of India — States & UTs | National fallback | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-30 | Fallback directory for incomplete jurisdiction records. |
| OSDMA | State — Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-30 | State emergency contacts portal. |
| KSDMA | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-30 | State disaster portal. |
| ASDMA | State — Assam | `https://asdma.assam.gov.in/` | 2026-12-30 | State disaster portal. |

The catalog also retains two clearly labelled `illustrative_demo` entries (`archived-charter-ref`, `live-outage-feed-unavailable`) so stale-data and unavailable-source UI states can be verified safely.

## Source Ownership & Update Process
- **Owners** are recorded per entry in `OFFICIAL_SOURCES[].owner` inside `catalog.js`:
  - Disaster Resilience Maintainers: NDMA, NDM India, SACHET.
  - Energy & Utility Maintainers: Ministry of Power / Electricity Rules.
  - Accessibility Maintainers: DEPwD / RPwD references.
  - Sanitation Maintainers: SBM-Urban references.
  - Grievance Escalation Maintainers: CPGRAMS (DARPG).
  - State Desk Maintainers: OSDMA, KSDMA, ASDMA.
- **Review cadence:**
  - Statutory/portal references: re-verify at least every **180 days** (`PLANNER_META.staleSourceDays`).
  - Operational/jurisdiction snapshots: re-verify at least every **7 days** (`PLANNER_META.staleNoticeDays`).
- **Update procedure:**
  1. Open the official URL directly (never rely on third-party blogs or cached copies).
  2. Confirm the URL still resolves, matches the stated jurisdiction, and has no conflicting amendment.
  3. Only set `hasVerifiedTimeline: true` and `officialTimelineLabel` when an authoritative government document states the exact timeline; clearly separate administrative grievance ceilings from emergency response SLAs.
  4. Update `lastVerified` (`YYYY-MM-DD`) and `sourceStatus` (`verified`, `stale`, or `unavailable`).
  5. Run the verification commands below to confirm `validateDatasetIntegrity` and all tests pass.

## Limitations & Privacy Safeguards
- **No live outage backend:** No municipal, utility, or DDMA API is connected. Records marked `illustrative_demo` demonstrate workflow states and are not live outage feeds.
- **No fabricated contacts or SLAs:** Missing local authority mappings, phone numbers, officer names, and state-specific repair-hour SLAs are never invented.
- **Not a submission portal:** Civic Help Setu does not transmit complaints or escalate tickets on the user's behalf (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`).
- **Data minimization:** Local browser drafts redact sensitive text, mask reference IDs to their last 4 characters, strip URL query/fragment strings, and support one-click deletion of all saved logs.

## Verification Commands
```bash
npx vitest run src/features/criticalInfrastructureOutageEscalation src/learn/LearnRoutes.test.jsx
npx eslint src/features/criticalInfrastructureOutageEscalation src/learn/routes/critical-infrastructure-outage-escalation.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/criticalInfrastructureOutageEscalation src/learn/routes/critical-infrastructure-outage-escalation.js
```
