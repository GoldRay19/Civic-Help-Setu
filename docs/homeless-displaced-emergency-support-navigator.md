# Homeless and Displaced Resident Emergency Support Navigator (`#8044`)

## Route & Architecture
- **Auto-discovered route:** `/learn/homeless-displaced-emergency-support-navigator`
  - Registry file: [`src/learn/routes/homeless-displaced-emergency-support-navigator.js`](../src/learn/routes/homeless-displaced-emergency-support-navigator.js) (picked up automatically by `src/learn/LearnRoutes.jsx`, avoiding edits to shared navigation files such as `src/App.jsx`).
- **Feature directory:** [`src/features/homelessDisplacedEmergencySupport/`](../src/features/homelessDisplacedEmergencySupport/)
  - `catalog.js` — Official government/statutory source registry (`dataKind: 'official_reference'`), 5 service categories (`night_shelter`, `temporary_relief_centre`, `food_support`, `sanitation_facility`, `identity_document_assistance`), 4 districts demonstrating full, partial, and zero-listing coverage gaps, privacy-safe `illustrative_demo` records, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phones, emails/UPI, Aadhaar/PAN, EPIC/passport, UDID/ration/welfare IDs, notice/ticket refs, OTP codes, and decimal GPS coordinates.
  - `schema.js` — Strict calendar date and UTC ISO-8601 timestamp checks plus validators for official sources, service records (including enforcing that every published access rule cites a known `accessRuleSourceId`), local report drafts, and full dataset integrity.
  - `engine.js` — Pure logic for availability-timestamp freshness (`>12h` aging, `>24h` stale), date freshness (`>3d` aging, `>7d` stale), stale linked-source propagation, duplicate-location detection (`detectDuplicateLocations`), district coverage-gap analysis (`analyzeDistrictCoverage`), multi-facet filtering/sorting, plain-text low-bandwidth brief generation, and checksum-tagged local report packets (`NOT_SUBMITTED_LOCAL_ONLY`).
  - `storage.js` — Offline-first `localStorage` persistence with mandatory pre-save redaction and safe in-memory fallback.
  - `IssueReportWorkflow.jsx` — Local-only safe reporting form for closed, inaccessible, wrong-hours, missing-facility, or duplicate listings, with live PII redaction previews and official portal hand-off links.
  - `HomelessDisplacedEmergencySupportNavigator.jsx` — Responsive, low-bandwidth, keyboard-accessible tabbed navigator reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Scoped `.hdn-*` stylesheet with light/dark CSS variables, `:focus-visible`, mobile stacking, `@media (prefers-reduced-motion: reduce)`, and `@media print`.

## Source Ownership & Official References
| Source | Jurisdiction | Owner | URL | Last Verified |
| --- | --- | --- | --- | --- |
| National Disaster Management Authority (NDMA) | National (India) | NDMA, Government of India | `https://ndma.gov.in/` | 2026-12-27 |
| MHA Disaster Management Division (NDM India) | National (India) | Ministry of Home Affairs | `https://ndmindia.mha.gov.in/` | 2026-12-27 |
| SACHET — Common Alerting Protocol (CAP) Portal | National (India) | NDMA / IMD / State SDMAs | `https://sachet.ndma.gov.in/` | 2026-12-27 |
| DAY-NULM SUH Operational Guidelines | National — ULBs | Ministry of Housing and Urban Affairs | `https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf` | 2026-12-27 |
| Ministry of Housing and Urban Affairs (MoHUA) | National (India) | MoHUA, Government of India | `https://mohua.gov.in/` | 2026-12-07 |
| DEPwD — Barrier-Free Environment | National (India) | DEPwD, Government of India | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-27 |
| National Food Security Act (NFSA) Portal | National (India) | Dept. of Food & Public Distribution | `https://nfsa.gov.in/` | 2026-12-07 |
| Swachh Bharat Mission (Gramin) Portal | National (India) | Dept. of Drinking Water and Sanitation | `https://swachhbharatmission.ddws.gov.in/` | 2026-12-07 |
| UIDAI — myAadhaar Self-Service Portal | National (India) | UIDAI | `https://myaadhaar.uidai.gov.in/` | 2026-12-07 |
| Odisha SDMA (OSDMA) — Shelter Locations | State — Odisha | OSDMA | `https://www.osdma.org/shelter-locations/` | 2026-12-27 |
| Odisha SDMA (OSDMA) — Emergency Contacts | State — Odisha | OSDMA | `https://www.osdma.org/emergency-contacts/` | 2026-12-27 |
| Kerala SDMA (KSDMA) | State — Kerala | KSDMA | `https://sdma.kerala.gov.in/` | 2026-12-27 |
| Assam SDMA (ASDMA) | State — Assam | ASDMA | `https://asdma.assam.gov.in/` | 2026-12-27 |
| CPGRAMS Public Grievance Portal | National (India) | DARPG, Government of India | `https://pgportal.gov.in/` | 2026-12-27 |
| National Portal of India — States & UTs | National / All States & UTs | NIC, Government of India | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-27 |
| Archived Emergency Relief Checklist Reference (stale example) | National (India) | NDMA (aged snapshot date) | `https://ndma.gov.in/` | 2026-03-15 |

## Update Process
1. **Verify official URLs and ownership:** Confirm each link resolves to its authorised government domain (`.gov.in`, `.nic.in`, or official SDMA domain like `osdma.org`) before updating `OFFICIAL_SOURCES` in `catalog.js`.
2. **Stamp real dates only:** Update `lastVerifiedAt` (`YYYY-MM-DD`) and `availabilityUpdatedAt` (`YYYY-MM-DDTHH:MM:SSZ`) only when a notice is actually reviewed. Never bump timestamps blindly.
3. **Reconcile duplicates safely:** Keep duplicate records visible while `detectDuplicateLocations` flags them. Merge only after confirming the authoritative district/municipal notice, preserving any newer accessibility or closure note.
4. **Track coverage gaps:** Run `analyzeDistrictCoverage` after every dataset update to verify which districts lack active listings in any of the five categories.
5. **Re-run validation:** Execute the Vitest and ESLint checks below before merging.

## Limitations & Safeguards
- **Not a live feed:** Sample facility listings (`dataKind: 'illustrative_demo'`) do not reflect live bed counts, meal supply, sanitation uptime, or counter queues.
- **No proof required to browse:** Access rules are displayed solely when linked to an official `accessRuleSourceId`. No ID, login, or document proof is required to browse.
- **No server submission:** Issue report drafts stay local to the user’s browser (`NOT_SUBMITTED_LOCAL_ONLY`) and automatically redact personal data and coordinates.
- **Offline verification note:** Source URLs were carried from the repository’s existing verified registries; live HTTP reachability was not re-probed during offline implementation.

## Verification Commands
```bash
npx vitest run src/features/homelessDisplacedEmergencySupport src/learn/LearnRoutes.test.jsx
npx eslint src/features/homelessDisplacedEmergencySupport src/learn/routes/homeless-displaced-emergency-support-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/homelessDisplacedEmergencySupport src/learn/routes/homeless-displaced-emergency-support-navigator.js
```
