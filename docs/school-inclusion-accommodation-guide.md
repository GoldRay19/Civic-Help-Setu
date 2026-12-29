# School Inclusion and Reasonable Accommodation Request Guide (`#7303`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/school-inclusion-accommodation-guide`
  - Route registry file: [`src/learn/routes/school-inclusion-accommodation-guide.js`](../src/learn/routes/school-inclusion-accommodation-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx` — zero shared files like `src/App.jsx`, `Navbar.jsx`, or `Services.jsx` are modified).
- **Feature directory:** [`src/features/schoolInclusionAccommodationGuide/`](../src/features/schoolInclusionAccommodationGuide/)
  - `schema.js` — Strict validators for ISO dates, source metadata, routing input, follow-up logs, citizen gap reports, and local administrator overrides.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adds extra redaction for student/school identifiers (UDID, roll/admission/APAAR/PEN numbers, OTP, IFSC, UPI, names, DOB, explicit diagnosis notes), HTTPS-only URL enforcement, and OWASP formula-safe CSV escaping.
  - `catalog.js` — Official references (`dataKind: 'official_reference'`), 10 State/UT profiles + `OTHER` fallback, 5 school-system/board variants (`state_govt_aided`, `cbse`, `cisce`, `nios`, `private_recognized`), 5 support domains with evidence checklists, accessible format options, 5-level escalation ladder, and transparent edge-case disclosures (`stale`, `missing`, `conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure logic for freshness evaluation (`>180 days` stale detection, expiry checks, missing HTTPS link detection), jurisdiction-aware routing separating `statutory_policy` from `local_implementation`, privacy-safe draft builder, JSON/CSV exports, admin override merging, and correction issue drafts.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save redaction and safe in-memory fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and plain-language inclusive-education glossary.
  - `CitizenPanels.jsx` — Accessible panels for checklists & accessible materials, request draft builder & follow-up log, escalation ladder, source directory with status/layer filters, citizen gap report form, and glossary.
  - `AdminPanel.jsx` — Local browser-simulation Administrator Maintenance Console for freshness KPIs, editing verification metadata, reviewing citizen correction proposals, audit logging, CSV audit export, and reverting overrides.
  - `SchoolInclusionAccommodationGuide.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) with keyboard-accessible tabs (Arrow/Home/End keys), `aria-live` announcements, skip link, and bilingual toggle.
  - `workspace.css` — Responsive, mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with DEPwD, DoSEL, NCERT, CBSE, CISCE, NIOS, CCPD, NCPCR, or any State education department. Nothing entered here is submitted externally, and no outcome is guaranteed.
2. **Zero-PII student protection:** Families are explicitly advised not to enter a student’s name, roll/admission ID, UDID, Aadhaar, medical diagnosis, phone, or email. All local drafts, logs, and reports pass through client-side redaction before storage or export.
3. **No live integration or invented values:** There is no live portal status, CWSN LOC window, or BRC stock API. Fees and deadlines not verified directly are transparently marked *“Not verified”* / *“No invented fees”* / *“No invented timelines”*.
4. **Policy vs. local implementation:** Every routing plan separates statutory national duties (e.g., RPwD Act 2016 Sections 16 & 17) from board circulars and local school/BRC execution.
5. **Transparent edge cases:**
   - `src-state-up-stale` carries `lastVerifiedDate: '2026-03-10'` to visibly demonstrate `>180 days` stale detection relative to `2026-12-29`.
   - `src-cisce` is explicitly marked `missing` because no direct current academic-year CWSN circular URL is indexed.
   - `src-edge-conflicting-window`, `src-edge-expired-circular`, and `src-edge-unavailable-brc` carry `dataKind: 'illustrative_edge_case'` to demonstrate transparent handling without fabricating live data.
6. **Local admin mode:** The Administrator Maintenance Console operates strictly in browser `localStorage` as a preview/simulation for maintainers; it does not write to a backend database or git repository.

## Update & Maintenance Procedures
1. Review official URLs, annual board circulars (CBSE/CISCE/NIOS), and State portal desks every **90–180 days**.
2. Update `lastVerifiedDate`, `expiresOn`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js` only after verifying directly against the official HTTPS portal.
3. Never delete caveats silently or guess replacement URLs — set `dataStatus` to `'stale'`, `'conflicting'`, `'expired'`, `'missing'`, or `'unavailable'` with a clear note.
4. Maintainers can preview updates and export an audit CSV using the **Local Admin Maintenance** toggle, then commit verified catalog updates via pull request.

## Official Sources Verified (`2026-12-29`)
- DEPwD / RPwD Act 2016: `https://www.disabilityaffairs.gov.in`
- DoSEL / Samagra Shiksha: `https://dsel.education.gov.in`
- NCERT PRASHAST Screening Portal: `https://prashast.education.gov.in`
- DIKSHA (Audiobooks & ISL): `https://diksha.gov.in`
- Sugamya Pustakalaya: `https://www.sugamyapustakalaya.org.in`
- UDID Portal: `https://swavlambancard.gov.in`
- CBSE Official Portal: `https://www.cbse.gov.in`
- NIOS Official Portal: `https://www.nios.ac.in`
- CISCE Official Portal: `https://cisce.org` (direct circular marked `missing`)
- CCPD (RPwD Act Section 74): `https://ccdisabilities.nic.in`
- NCPCR e-Baal Nidan: `https://www.ebaalnidan.nic.in`
- CPGRAMS Public Grievance Portal: `https://pgportal.gov.in`
- UP School Education Portal: `https://basiceducation.up.gov.in` (flagged `stale`, last verified `2026-03-10`)

## Verification Commands
```bash
npx vitest run src/features/schoolInclusionAccommodationGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/schoolInclusionAccommodationGuide src/learn/routes/school-inclusion-accommodation-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/schoolInclusionAccommodationGuide src/learn/routes/school-inclusion-accommodation-guide.js
npm run build
```
