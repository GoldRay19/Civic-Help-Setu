# Government Hostel Safety and Grievance Escalation Portal Guide (`#7304`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/government-hostel-safety-grievance-portal-guide`
  - Registry file: [`src/learn/routes/government-hostel-safety-grievance-portal-guide.js`](../src/learn/routes/government-hostel-safety-grievance-portal-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx` — zero edits to `App.jsx`, `Navbar.jsx`, `Services.jsx`, or shared locale/backend files).
- **Feature directory:** [`src/features/governmentHostelSafetyGrievancePortal/`](../src/features/governmentHostelSafetyGrievancePortal/)
  - `schema.js` — Strict validators for calendar-valid ISO dates, credential-free HTTPS official portal URLs (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`, `antiragging.in`, `hmas.mahait.org`), forbidden sensitive/live-status keys, official sources, disclosure items, citizen correction drafts, and administrator metadata overrides.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` with hostel-specific redaction (roll/enrolment/admission IDs, room/bed numbers, FIR/grievance refs, IFSC, UPI, bank account numbers, OTP/PIN/passwords, labeled names), non-echoing PII detection, and CSV formula-injection neutralization.
  - `catalog.js` — Verified HTTPS official sources, 6 emergency/confidential helplines, 5 institution variants (Public University/College, Govt. SC/ST/OBC/Minority Welfare, Residential School/EMRS/Minor, Working Women/Sakhi Niwas, ITI/Polytechnic), 6 full-lifecycle topics (Admission, Allotment, Facilities, Safety, Fee Disputes, Escalation), 8 mapped States/UTs + explicit `unmapped_state_ut` fallback, source-linked rules/fees/deadlines/authorities, plain-language status explanations, glossary, and clearly labeled illustrative/expired/conflicting disclosure records.
  - `engine.js` — Pure logic for freshness evaluation (`verified`, `aging`, `expired`, `conflicting`, `incomplete`, `unavailable`), jurisdiction/variant/urban-rural/confidential authority routing, admin override merging, KPI metrics, source filtering, PII-blocked draft/override builders, redacted `.txt` export, and formula-safe `.csv` export.
  - `storage.js` — Consent-gated offline-first `localStorage` adapter (`chs_govt_hostel_safety_grievance_portal_v1`) with pre-save sanitization/redaction, malformed JSON recovery, safe in-memory fallback, and one-click clear/withdrawal.
  - `CitizenPanels.jsx` — Accessible citizen panels for routing wizard, checklist/follow-up tracker, confidential helplines & status/glossary guide, official sources transparency ledger, and correction/broken-link reporting.
  - `AdminPanel.jsx` — Local client-side administrator maintenance sandbox for triaging citizen correction reports (`approved`, `needs_source`, `rejected`), adding/updating validated metadata overrides, inspecting the local audit log, and exporting a governance bundle JSON for PR review.
  - `GovernmentHostelSafetyGrievancePortalGuide.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStateContainer`, with skip link, single `<h1>`, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), online/offline indicator, snapshot reference date control, consent-gated local saving, and loading/empty/error+retry states.
  - `workspace.css` — Mobile-first responsive CSS with `>=44px` touch targets, `:focus-visible`, non-color-only text badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with UGC, MoSJE, MoTA, MoWCD, DARPG, any State/UT department, or any educational/hostel institution. Nothing submitted here files an official application or complaint or guarantees an outcome.
2. **No live status integration:** Live room vacancies, merit-list ranks, complaint tracking statuses, and portal downtimes are never queried or fabricated.
3. **No fabricated fees or deadlines:** Exact rent, mess advance, caution-deposit amounts, and admission deadlines are institution- and state-specific and are explicitly displayed as `unavailable` (*confirm on official portal*) rather than estimated.
4. **Transparent degraded data states:**
   - **Aging (`>120 days`):** `src_mh_hmas` (`lastVerifiedAt: '2026-08-20'`) automatically surfaces as `[AGING]` on `2026-12-29`.
   - **Expired (`>180 days`):** `src_old_fee_snapshot` (`lastVerifiedAt: '2026-04-05'`, `dataKind: 'illustrative_demo'`) automatically surfaces as `[EXPIRED]`.
   - **Conflicting:** `src_conflict_repair_jurisdiction` (`dataKind: 'illustrative_demo'`) surfaces as `[CONFLICT]` to demonstrate overlapping Warden/PWD/ULB repair notices.
   - **Incomplete:** `west_bengal`, `rule_welfare_elig`, and `rule_iti_poly_oversight` explicitly note partial mapping.
   - **Unavailable:** `unmapped_state_ut`, `fee_hostel_circular_unknown`, and `deadline_admission_cycle` fall back transparently to official directories.
5. **Confidential complaint handling & minor safeguarding:** Selecting confidential mode, retaliation risk, or immediate danger bypasses the local Warden desk and surfaces direct channels (`112`, `101`, `181`, `1098`, `1800-180-5522`, `1930`, NCW, NHRC, DCPU).
6. **Zero unnecessary personal data & no uploads:** File uploads, Aadhaar, PAN, student roll/enrolment IDs, room/bed numbers, bank/IFSC/UPI details, emails, phone numbers, and secrets are blocked from drafts/overrides without echoing and redacted before local persistence or export.
7. **Local administrator sandbox:** Tab 6 runs strictly in browser state with no fake server authentication or backend writes.

## Source Maintenance & Update Procedures
1. **Required fields:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, `jurisdiction`, HTTPS official `sourceUrl`, calendar-valid `lastVerifiedAt` (or `null`), `freshnessState`, `dataKind`, `ownerRole`, and `reviewCadenceDays` (14–365 days).
2. **Disclosure linkage:** Every item in `DISCLOSURE_ITEMS` must pass `validateDisclosureItem()` and reference an existing `sourceId`, `jurisdiction`, and `lastVerifiedAt` (or `null`).
3. **Freshness thresholds:** Sources older than **120 days** are automatically flagged `[AGING]`; older than **180 days** are flagged `[EXPIRED]`.
4. **Update workflow:**
   - Review pending reports in **Tab 6 (Admin Console)** or inspect GitHub issues/PRs.
   - Verify the live official HTTPS `.gov.in` / `.nic.in` / `.ac.in` / `.edu.in` circular before approving changes.
   - Never silently erase conflicting notices; mark `conflicting` or `incomplete` until resolved by an official clarification.
   - Update `src/features/governmentHostelSafetyGrievancePortal/catalog.js` (or apply a local override and export the `.json` governance bundle to attach to a PR).
   - Re-run tests, ESLint, Security ESLint, and production build.

## Verification Commands
```bash
npx vitest run src/features/governmentHostelSafetyGrievancePortal src/learn/LearnRoutes.test.jsx
npx eslint src/features/governmentHostelSafetyGrievancePortal src/learn/routes/government-hostel-safety-grievance-portal-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/governmentHostelSafetyGrievancePortal src/learn/routes/government-hostel-safety-grievance-portal-guide.js
npm run build
```
