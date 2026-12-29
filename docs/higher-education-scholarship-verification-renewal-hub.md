# Higher Education Scholarship Institute Verification and Renewal Hub (`#7302`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/higher-education-scholarship-verification-renewal-hub`
  - Route registry file: [`src/learn/routes/higher-education-scholarship-verification-renewal-hub.js`](../src/learn/routes/higher-education-scholarship-verification-renewal-hub.js) (auto-discovered by `src/learn/LearnRoutes.jsx` — zero shared files such as `src/App.jsx`, `Navbar.jsx`, or `Services.jsx` are modified).
- **Feature directory:** [`src/features/higherEducationScholarshipVerificationRenewalHub/`](../src/features/higherEducationScholarshipVerificationRenewalHub/)
  - `schema.js` — Strict validators for real calendar ISO dates, routing inputs, masked follow-up logs, citizen gap reports, and local administrator metadata overrides.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds scholarship-specific redaction (NSP/State application IDs, Aadhaar/VID, APAAR/ABC IDs, PAN, bank account numbers, IFSC, UPI IDs, OTP/PIN/passwords, labeled roll/PRN/enrollment IDs, student names, DOB), HTTPS-only URL enforcement, and OWASP formula-safe CSV escaping.
  - `catalog.js` — Six workflow tracks (`institute_verification`, `course_mapping`, `renewal`, `attendance_conditions`, `bank_validation`, `rejected_applications`), seven scheme branches, ten jurisdiction profiles including safe `OTHER` fallback, five-level official escalation ladder, verified official HTTPS portals, and transparent edge-case disclosures (`stale`, `missing`, `conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure, deterministic freshness evaluator (`>180 days` stale detection, expiry detection, missing HTTPS link checks), admin override merging, scheme/jurisdiction/course-mode/attendance branching planner, redacted plain-text draft builder, JSON export, and formula-safe audit CSV export.
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction and in-memory fallback for SSR / restricted browser contexts.
  - `translations.js` — Bilingual UI labels (`en`, `hi`) and plain-language glossary.
  - `CitizenPanels.jsx` — Accessible panels for workflow checklists, redacted draft builder & local follow-up log, official contact escalation ladder, filterable source directory, citizen gap report form, and plain-language glossary.
  - `AdminPanel.jsx` — Local browser-simulation Administrator Maintenance Console for freshness KPIs, metadata overrides with strict validation, citizen gap-report review queue, local audit log, CSV export, and override reset/revert.
  - `HigherEducationScholarshipHub.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), keyboard-accessible tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), skip link, `aria-live` status announcements, bilingual toggle, and UI state previews.
  - `workspace.css` — Mobile-first responsive styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges (symbol + label), `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with NSP, PFMS, NPCI, AICTE, UGC, DST, DoSJE, Ministry of Tribal Affairs, DEPwD, RBI, DARPG, or any State scholarship department or educational institution. Nothing entered here is sent externally, and no scholarship approval or disbursement is guaranteed.
2. **No live integration or invented values:** There is no live NSP, PFMS, NPCI mapper, or State portal API integration. No helpline phone numbers, email addresses, fees, universal deadlines, statutory SLAs, or universal attendance percentages are invented.
3. **Zero unnecessary personal data:** Users are warned not to enter passwords, OTPs, UPI PINs, Aadhaar/VID, PAN, bank account numbers, IFSC codes, APAAR/ABC IDs, student names, or document scans. Client-side redaction protects local drafts, logs, gap reports, and exports.
4. **Policy vs. scheme vs. local execution:** Every navigation plan separates national/policy boundaries, scheme-specific guidelines, and local state/institution execution.
5. **Transparent edge-case disclosures:**
   - `src-up-stale` (`https://scholarship.up.gov.in/`) carries `lastVerifiedDate: '2026-02-15'` relative to `2026-12-29` to visibly demonstrate `>180 days` stale detection.
   - `src-edge-missing-state` and `src-edge-missing-attendance` transparently flag missing unindexed local rules/URLs.
   - `src-edge-conflict-name`, `src-edge-expired-window`, and `src-edge-live-unavailable` carry `dataKind: 'illustrative_edge_case'` to demonstrate transparent conflict, expiry, and unavailable-status handling without fabricating live notices.
6. **Local admin simulation:** The Administrator Maintenance Console operates strictly in browser `localStorage`; it does not mutate backend databases, git history, or production files.

## Update & Maintenance Procedures
1. Review official HTTPS portal URLs, active academic-year scheme PDFs, and State portal notices every **90–180 days**.
2. Update `lastVerifiedDate`, `expiresOn`, `dataStatus`, and `HUB_META.ruleVersion` in `catalog.js` only after directly verifying against the official HTTPS portal.
3. Never delete caveats silently or guess replacement URLs — mark records as `stale`, `missing`, `conflicting`, `expired`, or `unavailable` with a plain-language explanation.
4. Maintainers can preview updates and export an OWASP formula-safe audit CSV via **Local Admin Maintenance**, then submit verified updates to `catalog.js` through a pull request.

## Official Top-Level Portals Referenced (`2026-12-29`)
- National Scholarship Portal: `https://scholarships.gov.in/` and `https://scholarships.gov.in/public/`
- PFMS: `https://pfms.nic.in/`
- DBT Bharat: `https://dbtbharat.gov.in/`
- NPCI: `https://www.npci.org.in/`
- AICTE: `https://www.aicte.gov.in/`
- INSPIRE-SHE FAQ (DST): `https://www.online-inspire.gov.in/Content/SHEFAQ`
- DoSJE: `https://socialjustice.gov.in/`
- Ministry of Tribal Affairs: `https://tribal.nic.in/`
- DEPwD: `https://disabilityaffairs.gov.in/`
- UGC: `https://www.ugc.gov.in/`
- UGC e-Samadhaan: `https://samadhaan.ugc.ac.in/`
- RBI Integrated Ombudsman (CMS): `https://cms.rbi.org.in/`
- CPGRAMS: `https://pgportal.gov.in/`
- Maharashtra MahaDBT: `https://mahadbt.maharashtra.gov.in/`
- Karnataka SSP: `https://ssp.postmatric.karnataka.gov.in/`
- Bihar PMS Online: `https://pmsonline.bih.nic.in/`
- West Bengal OASIS: `https://oasis.gov.in/`
- Uttar Pradesh Scholarship Portal (flagged `stale`, last verified `2026-02-15`): `https://scholarship.up.gov.in/`

## Verification Commands
```bash
npx vitest run src/features/higherEducationScholarshipVerificationRenewalHub src/learn/LearnRoutes.test.jsx
npx eslint src/features/higherEducationScholarshipVerificationRenewalHub src/learn/routes/higher-education-scholarship-verification-renewal-hub.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/higherEducationScholarshipVerificationRenewalHub src/learn/routes/higher-education-scholarship-verification-renewal-hub.js
npm run build
```
