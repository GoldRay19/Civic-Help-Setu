# Emergency Food & Drinking-Water Distribution Verification Directory (`#8040`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/emergency-food-water-distribution-directory`
  - Registry file: [`src/learn/routes/emergency-food-water-distribution-directory.js`](../src/learn/routes/emergency-food-water-distribution-directory.js) (auto-loaded by `src/learn/LearnRoutes.jsx` so shared shell files remain untouched).
- **Feature directory:** [`src/features/emergencyFoodWaterDirectory/`](../src/features/emergencyFoodWaterDirectory/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), illustrative distribution records (`food_distribution`, `community_kitchen`, `drinking_water`), state/district scopes, segregated unverified seed reports, verification steps, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phone numbers, emails/UPI handles, Aadhaar/PAN, ration/NFSA/UDID card IDs, OTPs, and reference codes; strips URL query/fragment params; neutralizes CSV formula injection.
  - `schema.js` — Strict calendar ISO date & UTC timestamp validators, official source validator, distribution point validator (including `timingHistory`), report validator (forbidding `confirmedAvailability: true`), form draft validator, and full dataset integrity validator.
  - `engine.js` — Freshness SLA engine (`>12h` aging, `>24h` stale confirmation, stale/unavailable source propagation), timing-change analyzer, conflicting-report detector, directory audit summary, multi-facet filter/sort, redacted local report packet builder, and low-bandwidth `.txt`/`.csv`/`.json` exporters.
  - `storage.js` — Offline-first `localStorage` storage for unverified local review-queue reports with mandatory pre-save redaction and in-memory fallback.
  - `ReviewQueuePanel.jsx` — Accessible segregated review queue displaying conflicting-signal alerts, report submission form with inline `aria-invalid`/`aria-describedby` errors and live redaction previews, and local triage actions.
  - `EmergencyFoodWaterDirectory.jsx` — Responsive, low-bandwidth, keyboard-accessible directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), plus unavailable-source fallback UI.
  - `workspace.css` — Scoped `.efwd-*` styles supporting light/dark CSS variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layout, and `@media print`.

## Source Ownership & Update Process
| Source | Jurisdiction | Owner | URL | Last Verified | SLA |
| --- | --- | --- | --- | --- | --- |
| NDMA | National | NDMA, Government of India | `https://ndma.gov.in/` | 2026-12-29 | 180d |
| SACHET (CAP Alerts) | National | NDMA / C-DOT | `https://sachet.ndma.gov.in/` | 2026-12-30 | 30d |
| MHA NDM India | National | Ministry of Home Affairs | `https://ndmindia.mha.gov.in/` | 2026-12-28 | 180d |
| NDRF | National | NDRF | `https://ndrf.gov.in/` | 2026-12-28 | 180d |
| NFSA | National | DFPD | `https://nfsa.gov.in/` | 2026-12-27 | 180d |
| DFPD | National | Ministry of Consumer Affairs, Food & PD | `https://dfpd.gov.in/` | 2026-12-27 | 180d |
| FSSAI | National | FSSAI | `https://fssai.gov.in/` | 2026-12-26 | 180d |
| Jal Jeevan Mission | National | DDWS | `https://jaljeevanmission.gov.in/` | 2026-12-27 | 180d |
| DEPwD Barrier-Free | National | DEPwD | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` | 2026-12-27 | 180d |
| OSDMA | State — Odisha | OSDMA | `https://www.osdma.org/` | 2026-12-29 | 90d |
| KSDMA | State — Kerala | KSDMA | `https://sdma.kerala.gov.in/` | 2026-12-29 | 90d |
| ASDMA | State — Assam | ASDMA | `https://asdma.assam.gov.in/` | 2026-12-29 | 90d |
| CPGRAMS | National | DARPG | `https://pgportal.gov.in/` | 2026-12-27 | 180d |
| National Portal of India | National | NIC | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-27 | 180d |
| Archived Emergency Dry-Ration SOP (stale demo) | National | DFPD (snapshot) | `https://dfpd.gov.in/` | 2026-03-10 | 180d |
| Regional Water Tanker Bulletin Feed (unavailable demo) | State — Assam | DEOC (snapshot) | `https://asdma.assam.gov.in/` | 2026-12-29 | 30d |

### Update Workflow
1. Verify any change in provider, service window, accessibility, or eligibility against an official DDMA/SDMA/ULB bulletin or SACHET alert.
2. When hours change, update `serviceWindow.display` and `serviceWindow.effectiveFrom` **and** append the previous hours to `timingHistory` so superseded timings stay auditable and never appear as active.
3. Keep `lastConfirmedAt` in UTC ISO-8601 format (`YYYY-MM-DDTHH:MM:SSZ`). Entries older than 24 hours automatically surface as stale.
4. Citizen or volunteer reports about closures, inaccessibility, or changed timings enter the **Review Queue** with `confirmedAvailability: false`. An authorized source must publish a fresh official notice before confirmed availability changes.
5. Re-run `privacyAndSchema.test.js` and `engine.test.js` after editing `catalog.js`.

## Privacy Safeguards & Limitations
- All sample distribution records are `illustrative_demo` framework entries using generic ward-level descriptions with zero personal names, phone numbers, emails, Aadhaar/PAN/ration IDs, or private addresses.
- Review-queue submissions are local-only (`NOT_SUBMITTED_LOCAL_ONLY`); Civic Help Setu does not transmit submissions to government servers, verify live food/water stock, or guarantee queue wait times or delivery timelines.
- Emergency disaster food and drinking-water access is noted as not requiring ID documents.
- Low-bandwidth `.txt`, `.csv`, and `.json` exports exclude unverified review-queue reports from confirmed listings.

## Verification Commands
```bash
npx vitest run src/features/emergencyFoodWaterDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyFoodWaterDirectory src/learn/routes/emergency-food-water-distribution-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyFoodWaterDirectory src/learn/routes/emergency-food-water-distribution-directory.js
npm run build
```
