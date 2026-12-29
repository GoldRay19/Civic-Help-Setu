# Public Library Accessibility and Membership Service Directory (`#7305`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-library-accessibility-membership-directory`
  - Registry file: [`src/learn/routes/public-library-accessibility-membership-directory.js`](../src/learn/routes/public-library-accessibility-membership-directory.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/publicLibraryAccessibilityDirectory/`](../src/features/publicLibraryAccessibilityDirectory/)
  - `schema.js` — Strict validators for ISO calendar dates, credential-free HTTPS URLs, forbidden privacy/live-status fields (`aadhaar`, `libraryCardNumber`, `borrowingHistory`, `liveSeats`, etc.), official source entries, correction submissions, administrator metadata overrides, and follow-up entries.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` with extra redaction for library card IDs, OTPs, complaint references, house/flat numbers, IFSC/UPI, reading/borrowing history detection, HTTPS-only URL stripping, and CSV formula-injection neutralization.
  - `catalog.js` — Reuses verified facility data read-only from `src/data/libraryFacilities.js` and `src/data/libraryAccessRecords.js`, layered with governance metadata (update owner roles, 90-day review cadences, complaint/escalation channels), national statutory/system references (RPwD Act 2016, CCPD, CPGRAMS, Sugamya Pustakalaya, NDLI, NVLI, SWAYAM, RRRLF), workflow checklists, plain-language glossary, and one clearly labeled illustrative edge-case record demonstrating `conflicting` disclosure.
  - `engine.js` — Pure logic for freshness evaluation (`fresh`, `aging`, `stale`, `future_date`, `missing_date`, `missing_source`, `conflicting`, `expired`, `unavailable`), directory normalization, administrator override merging, multi-criteria filtering, jurisdiction-aware routing, governance KPI aggregation, audit table rows, and CSV/JSON exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_public_library_accessibility_dir_v1`) with automatic pre-save redaction, corruption recovery, and safe in-memory fallback.
  - `CitizenPanels.jsx` — Accessible citizen UI for directory browsing & detail drawer, jurisdiction-aware service workflow & checklist/follow-up tracker, correction submission form with privacy guardrails, and official sources/ownership/glossary audit view.
  - `AdminPanel.jsx` — Local client-side administrator maintenance sandbox for triaging citizen correction reports (`approved`, `needs_source`, `rejected`), editing verified facility overrides with strict validation, inspecting audit logs, and exporting governance bundles as JSON.
  - `PublicLibraryAccessibilityDirectory.jsx` — Main responsive workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with arrow-key roving-tabindex navigation, offline banner, loading/error/retry states, reference date switcher, and reset control.
  - `workspace.css` — Mobile-first responsive styling with `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with the Ministry of Culture, any State Directorate of Public Libraries, CCPD, or any public library. No form submits a government application or guarantees outcomes.
2. **No live status integration:** Live seat counts, reading-room vacancy, queue wait times, and real-time catalogue availability are not integrated and never claimed.
3. **No fabricated fees, dates, or SLAs:** Missing values (such as unconfirmed University of Delhi Braille Library step-free access, unpublished effective dates, or unverified complaint response SLAs) are explicitly shown as *Not verified — check official portal* or `unknown`.
4. **Illustrative edge-case transparency:** `illustrative-conflicting-municipal-branch` and `src-illustrative-conflict` carry `dataKind: 'illustrative_edge_case'` and are visually badged (and toggleable) solely to demonstrate conflict disclosure.
5. **Local administrator sandbox:** The Administrator Maintenance Console runs exclusively in browser state with no fake server authentication or backend mutation claims. Reviewed changes export as JSON for repository PR review.
6. **Reader privacy:** Borrowing history, borrowed book titles, and reading preferences are actively blocked from correction submissions. Personal identifiers and library card numbers are redacted before local persistence or export.

## Update & Ownership Procedures
- Each facility and system source names an `ownerRole` and `reviewCadenceDays` (default **90 days** for facility records, **180 days** for statutory/system portals).
- Records older than **180 days** (for example, Kerala State Central Library verified `2024-01-10` in seed data) automatically surface as **Stale** until re-verified against an official HTTPS link.
- Maintainers reviewing citizen submissions should:
  1. Verify every changed fee, rule, accessibility attribute, or escalation channel against a dated official HTTPS source.
  2. Never silently delete conflicting wording; mark `recordStatus: 'conflicting'` or `'unavailable'` until resolved.
  3. Update `src/data/libraryFacilities.js` / `src/data/libraryAccessRecords.js` or `catalog.js`, export the JSON audit bundle if helpful, and re-run tests, lint, security lint, and production build.

## Official Sources Referenced
- Rights of Persons with Disabilities Act, 2016 (India Code): `https://www.indiacode.nic.in/`
- Office of the Chief Commissioner for Persons with Disabilities (CCPD): `https://ccdisabilities.nic.in/`
- CPGRAMS Public Grievance Portal: `https://pgportal.gov.in/`
- Sugamya Pustakalaya: `https://sugamyapustakalaya.in`
- National Digital Library of India (NDLI) FAQ: `https://ndl.iitkgp.ac.in/faq`
- National Virtual Library of India (NVLI): `https://nvli.in`
- SWAYAM: `https://swayam.gov.in`
- Raja Rammohun Roy Library Foundation (RRRLF): `https://www.rrrlf.gov.in/`
- Facility portals imported from `src/data/libraryFacilities.js` and `src/data/libraryAccessRecords.js`: Delhi Public Library (`dpl.gov.in`), National Library of India (`nationallibrary.gov.in`), Anna Centenary Library (`annacentenarylibrary.org`), Karnataka DPL (`dpl.karnataka.gov.in`), Telangana DPL (`publiclibraries.telangana.gov.in`), Asiatic Society of Mumbai (`asiaticsociety.org.in`), State Central Library Kerala (`statelibrary.kerala.gov.in`), and University of Delhi Braille Library (`duls.du.ac.in/brll/`).

## Verification Commands
```bash
npx vitest run src/features/publicLibraryAccessibilityDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicLibraryAccessibilityDirectory src/learn/routes/public-library-accessibility-membership-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicLibraryAccessibilityDirectory src/learn/routes/public-library-accessibility-membership-directory.js
npm run build
```
