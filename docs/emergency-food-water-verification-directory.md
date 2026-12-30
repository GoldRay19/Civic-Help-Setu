# Emergency Food and Drinking-Water Distribution Verification Directory (`#8040`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/emergency-food-water-verification-directory`
  - Registry file: [`src/learn/routes/emergency-food-water-verification-directory.js`](../src/learn/routes/emergency-food-water-verification-directory.js) (auto-loaded by `src/learn/LearnRoutes.jsx`; avoids edits to shared navigation files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx`).
- **Feature directory:** [`src/features/emergencyFoodWaterVerification/`](../src/features/emergencyFoodWaterVerification/)
  - `catalog.js` — Official government/statutory sources (`dataKind: 'official_reference'`), state/district/department profiles, illustrative emergency food/community-kitchen/drinking-water records (`verified`, `conflicting`, `stale`, `incomplete`, `unavailable`, `superseded`), illustrative seed review-queue reports, citizen steps, and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks phones, emails/UPI, Aadhaar/PAN, ration/UDID/ABHA/BPL IDs, OTPs, coordinates, and memo reference IDs; hardens CSV exports against spreadsheet formula injection.
  - `schema.js` — Strict calendar ISO date & timezone-aware ISO timestamp validation, official source validator, distribution-point validator (including schedule-change history), review-queue record & form validators, and dataset integrity check.
  - `engine.js` — Hour-level freshness SLA (`>24h` aging, `>48h` stale), day-level policy source SLA (`>180d` stale with propagation), changed-timing inspector, opposing/conflicting report detector, `resolvePublicAvailability` invariant (ensuring unverified reports never show as confirmed availability), queue-transition guard, authority routing, and low-bandwidth CSV/TXT/JSON builders with byte sizes and FNV-1a checksums.
  - `storage.js` — Offline-first `localStorage` persistence for local review-queue reports and triage state overrides with mandatory pre-save redaction and in-memory fallback.
  - `ReviewQueuePanel.jsx` — Accessible review-queue form with live PII redaction previews, masked references, inline `aria-invalid`/`aria-describedby` errors, separate queue listing, and local-only triage controls.
  - `EmergencyFoodWaterVerificationDirectory.jsx` — Responsive, keyboard-accessible tabbed directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) plus unavailable-source state and low-bandwidth downloads.
  - `workspace.css` — Scoped `.efwv-*` CSS with light/dark theme variables, `:focus-visible` outlines, `@media (prefers-reduced-motion: reduce)`, mobile layout support, zero image assets, and `@media print`.

## Official Source Ownership & Update Process
| Source | Jurisdiction | Owner | Update Cadence | URL |
| --- | --- | --- | --- | --- |
| NDMA | National | NDMA, Government of India | Reviewed every 180 days or on guideline updates | `https://ndma.gov.in/` |
| SACHET (CAP Alert Portal) | National | NDMA / Integrated Alert System | Real-time official alerts during active events | `https://sachet.ndma.gov.in/` |
| MHA Disaster Management Division (NDM India) | National | Ministry of Home Affairs | Daily situation reports during emergencies | `https://ndmindia.mha.gov.in/` |
| NDRF | National | NDRF, Ministry of Home Affairs | Periodic advisories and deployments | `https://ndrf.gov.in/` |
| NFSA / DFPD | National | Dept. of Food & Public Distribution | Reviewed every 180 days | `https://nfsa.gov.in/` |
| Jal Jeevan Mission | National | Dept. of Drinking Water & Sanitation | Reviewed every 180 days | `https://jaljeevanmission.gov.in/` |
| FSSAI | National | FSSAI, MoHFW | Reviewed every 180 days | `https://www.fssai.gov.in/` |
| DEPwD Barrier-Free Guidelines | National | Dept. of Empowerment of Persons with Disabilities | Reviewed every 180 days | `https://depwd.gov.in/en/creation-of-barrier-free-environment/` |
| OSDMA | State — Odisha | OSDMA, Government of Odisha | State EOC updates + 180-day audit | `https://www.osdma.org/emergency-contacts/` |
| KSDMA | State — Kerala | KSDMA, Government of Kerala | State EOC updates + 180-day audit | `https://sdma.kerala.gov.in/` |
| ASDMA | State — Assam | ASDMA, Government of Assam | Daily during monsoon floods + 180-day audit | `https://asdma.assam.gov.in/` |
| CPGRAMS | National | DARPG, Government of India | Official grievance portal + 180-day audit | `https://pgportal.gov.in/` |
| National Portal of India — States & UTs | National | NIC, Government of India | Reviewed every 180 days | `https://www.india.gov.in/official-website-states-and-union-territories` |
| Archived Emergency Food & Water Standards Notice (stale demo) | National | NDMA (stale-link audit record) | Intentionally dated `2026-03-10` to demonstrate stale detection | `https://ndma.gov.in/` |

### Update Workflow
1. Confirm active advisories on the relevant SDMA/DDMA bulletin or SACHET portal before changing any distribution-point status, service window, or provider name.
2. When a service window changes, preserve the prior entry inside `scheduleChanges` (`changedAt`, `previousWindow`, `updatedWindow`, `reason`, `sourceId`) so residents and reviewers can audit changed timings.
3. Re-stamp `lastConfirmedAt` (ISO 8601 timestamp with timezone offset) and `lastVerifiedAt` (`YYYY-MM-DD`) only after official confirmation; records older than **48 hours** automatically surface as stale.
4. Citizen or volunteer reports logged in the Review Queue are stored strictly separately and **never** promoted to confirmed availability without an updated official source record.

## Key Safeguards & Limitations
- **Unverified reports never confirm availability:** Even a `reopened_claim` report in the Review Queue cannot mark a stale, conflicting, unavailable, superseded, or disputed point as confirmed open.
- **Sample data disclaimer:** Distribution points and seed reports use `dataKind: 'illustrative_demo'` with generic ward-level descriptions. They do **not** reflect live disaster food or drinking-water availability.
- **No server submission or invented contacts:** Review-queue entries stay local in browser storage (`NOT_SUBMITTED_LOCAL_ONLY`) after automatic PII redaction. No personal phone numbers, helplines, emails, or operational timelines are invented.
- **Low-bandwidth exports:** TXT, CSV (RFC 4180 + formula-injection hardened), and JSON downloads omit images, tracking scripts, and personal data, with optional `confirmedOnly` filtering that excludes flagged and unverified points.

## Verification Commands
```bash
npx vitest run src/features/emergencyFoodWaterVerification src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyFoodWaterVerification src/learn/routes/emergency-food-water-verification-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyFoodWaterVerification src/learn/routes/emergency-food-water-verification-directory.js
npm run build
```
