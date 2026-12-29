# Rental Housing Deposit Dispute and Tenant Grievance Guide (`#7312`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/rental-housing-deposit-dispute-guide`
  - Registry file: [`src/learn/routes/rental-housing-deposit-dispute-guide.js`](../src/learn/routes/rental-housing-deposit-dispute-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving shared files such as `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, and existing `TenantDepositDisputePage.jsx` untouched).
- **Feature directory:** [`src/features/rentalHousingDepositDisputeGuide/`](../src/features/rentalHousingDepositDisputeGuide/)
  - `schema.js` — Strict validators for ISO calendar dates, currency inputs, official sources, deduction ledger items, follow-up milestones, and source-correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for OTPs, IFSC/UPI handles, bank account numbers, unit/flat numbers, and formal case/agreement reference IDs; also provides strict HTTPS URL guarding and CSV formula-injection neutralization.
  - `catalog.js` — Official statutory and portal references (`dataKind: 'official_reference'`), 8 state profiles (Tamil Nadu, Uttar Pradesh, Andhra Pradesh, Assam, Maharashtra, Karnataka, NCT of Delhi, West Bengal) + generic fallback, explicitly separating Model Tenancy Act-aligned laws from legacy Rent Control / contractual regimes, deduction categories, tenancy term review questions, evidence checklist, escalation ladder, and clearly labeled illustrative edge cases (`unavailable`, `conflicting`, `expired`).
  - `engine.js` — Pure deterministic functions for source freshness (`>180 days` stale detection, missing/invalid dates/URLs, unavailable/conflicting/expired/superseded states), jurisdiction-aware routing, deduction ledger math & warning flags, tenancy term gap auditing, privacy-safe grievance draft generation, formula-safe CSV/JSON export, and source-correction draft generation.
  - `storage.js` — Opt-in localStorage persistence (`storageConsent: false` by default) with automatic pre-save redaction, schema validation, explicit clear-all purge, and in-memory fallback.
  - `translations.js` — Bilingual UI copy (`en`, `hi`) and plain-language tenancy glossary.
  - `GuidePanels.jsx` — Accessible panels for Deduction Ledger, Tenancy Terms & State-Law Comparison, Evidence Checklist & Grievance Draft, Follow-Up Log, Mediation & Escalation Ladder, Official Source Registry, Gap Reporting, and Glossary.
  - `RentalHousingDepositDisputeGuide.jsx` — Responsive, keyboard-accessible main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with MoHUA, NALSA, any SLSA/DLSA, any Rent Authority/Tribunal, or eCourts. Nothing entered here is submitted externally.
2. **No legal advice or outcome guarantees:** Deduction flags (such as normal wear & tear or missing invoice) indicate common review points only — never a prediction or ruling.
3. **No live status integration:** All statutory references and portal links are static curated records (`dataKind: 'official_reference'`). This workflow never fetches live court, portal, or case statuses.
4. **No invented fees, deadlines, or uniform caps:** Filing fees, response timelines, and notice-period SLAs are explicitly marked *"Not verified — check official portal"* unless confirmed by an enacted state statute text. The Model Tenancy Act, 2021 (Section 11: 2 months residential / 6 months non-residential) is treated strictly as an advisory benchmark until enacted by a State/UT.
5. **Opt-in local storage & privacy minimization:** Local persistence is **disabled by default** until the user explicitly opts in. Drafts and saved notes automatically redact OTPs, Aadhaar, PAN, phones, emails, bank/UPI details, unit numbers, and formal reference IDs.
6. **Stale & illustrative edge-case transparency:**
   - `src-wb-stale` carries `lastVerifiedDate: '2026-04-12'` (`>180 days` before `2026-12-29`) to visibly trigger stale-source warnings and re-verification prompts.
   - Three entries (`src-legacy-unavailable-example`, `src-conflicting-example`, `src-expired-circular-example`) are explicitly tagged `dataKind: 'illustrative_edge_case'` to demonstrate transparent handling of unavailable links, conflicting guidance, and expired circulars.

## Update & Maintenance Process
- Re-verify official URLs, enacted state amendments, and portal status every **90–180 days** (update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js`).
- When a rule or link becomes stale, conflicting, expired, or unreachable, mark `dataStatus` explicitly instead of silently removing warnings or guessing replacement URLs.
- Contributors can use Tab 8 (*Report Gap*) to generate a privacy-safe issue description.
- Re-run tests, lint, security lint, and production build after every catalog or rule change.

## Official Sources Reviewed (`2026-12-29`)
- Model Tenancy Act, 2021 (MoHUA): `https://mohua.gov.in/`
- India Code (Central & State Acts): `https://www.indiacode.nic.in/`
- NALSA (Legal Aid, Mediation & Lok Adalat): `https://nalsa.gov.in/`
- Tamil Nadu Tenancy Registration Portal: `https://www.tenancy.tn.gov.in/`
- Uttar Pradesh Official Portal: `https://up.gov.in/`
- IGR Maharashtra (Leave & Licence e-Registration): `https://www.igrmaharashtra.gov.in/`
- Maharashtra State Legal Services Authority: `https://legalservices.maharashtra.gov.in/`
- Delhi State Legal Services Authority: `https://dslsa.org/`
- Karnataka State Legal Services Authority: `https://kslsa.kar.nic.in/`
- eCourts India Services Portal: `https://services.ecourts.gov.in/`
- West Bengal Premises Tenancy Act Reference (`src-wb-stale`, flagged stale >180d): `https://www.indiacode.nic.in/`

## Verification Commands
```bash
npx vitest run src/features/rentalHousingDepositDisputeGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/rentalHousingDepositDisputeGuide src/learn/routes/rental-housing-deposit-dispute-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/rentalHousingDepositDisputeGuide src/learn/routes/rental-housing-deposit-dispute-guide.js
npm run build
```
