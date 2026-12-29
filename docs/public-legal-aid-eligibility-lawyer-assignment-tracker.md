# Public Legal Aid Eligibility, Lawyer Assignment & Follow-Up Tracker (#6946)

Route: `/learn/public-legal-aid-eligibility-lawyer-assignment-tracker` (auto-discovered via `src/learn/routes/public-legal-aid-eligibility-lawyer-assignment-tracker.js` — zero edits to shared routing files).

## Scope & Non-Determination Boundary
This module is an **independent information and navigation aid only**. It is **not** a government service, legal aid application portal, eligibility determination engine, LSAMS integration, lawyer assignment system, emergency dispatch service, or guarantee of outcome.

## Architecture & Data Flow
1. **Catalog (`catalog.js`):** Holds central (NALSA/SCLSC), state (SLSA/HCLSC), district (DLSA/LADCS), and local (TLSC/Clinics) jurisdiction profiles, Section 12 informational categories, document items, tracker milestones, escalation ladder, glossary, and vetted HTTPS `.gov.in` / `.nic.in` official source records.
2. **Validation & Privacy (`schema.js`, `privacy.js`):** Reuses shared helpers from `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Enforces strict ISO dates, HTTPS `.gov.in` / `.nic.in` URLs, disallowed upload key stripping, and redaction of Aadhaar, PAN, EPIC/Passport, phone, email, OTP/PIN, secrets/tokens, bank accounts, IFSC, UPI, cards, CNR numbers, LSAMS/case/FIR/UDID references, coordinates, and labeled personal names.
3. **Pure Engine (`engine.js`):** Resolves jurisdiction-aware routes, flags records older than **180 days** as `[OUTDATED]`, generates tailored document checklists, summarizes local milestone progress without fabricating SLAs, validates local correction report drafts, and builds redacted `.txt`/`.json` exports.
4. **Consent-Gated Local Storage (`storage.js`):** Writes **zero** data to `localStorage` unless the user explicitly ticks the consent checkbox. Falls back safely to in-memory storage if `localStorage` is unavailable, automatically redacts text before persisting, and purges stored data on one-click clear or consent withdrawal.
5. **Accessible UI (`PublicLegalAidTracker.jsx`, `TrackerPanels.jsx`, `workspace.css`):** Uses `StandardPageHeader` (single `<h1>`), `AsyncStatePanel` (`loading`, `empty`, `error`), skip link, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live `online`/`offline` detection, and English/Hindi UI copy (`translations.js`).
6. **Zero Data Transmission:** Nothing leaves the browser. External official links open `.gov.in` / `.nic.in` portals directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` (`2026-12-28`) to `[OUTDATED]`.
3. **Incomplete, Conflicting, Unavailable, or Outdated Data:**
   - Do **not** fabricate state-specific Section 12(h) income ceilings, TLSC sitting hours, or lawyer-assignment SLA days.
   - Surface missing coverage as `incomplete` (`[INCOMPLETE]`), differing portals/mirrors as `conflicting` (`[CONFLICT]`), unverified local timetables as `unavailable` (`[UNAVAILABLE]`), and >180-day snapshots as `outdated` (`[OUTDATED]`).
   - Tag non-official edge-case examples with `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live HTTPS `.gov.in` / `.nic.in` portal and current statutory notification, update `ruleVersion` and `lastVerifiedAt`, and re-run Vitest, ESLint, Security ESLint, and Vite build checks.

## Correction Reporting Workflow
1. Open **7. Report Correction**.
2. Choose an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter the affected geography, optional HTTPS `.gov.in` / `.nic.in` URL, and a summary (≥15 characters, no personal data).
3. `buildCorrectionReportDraft()` validates inputs, blocks sensitive strings **without echoing them**, and builds a **local, unsent JSON draft**.
4. Submit verified corrections via a GitHub issue or pull request updating `src/features/publicLegalAidTracker/catalog.js`.

## Privacy Guarantees
- No file uploads accepted anywhere in the workflow.
- Zero server transmission or LSAMS integration.
- Consent-gated browser-only persistence with automatic redaction and one-click deletion.
- Immediate emergency guidance directs users to official emergency services (`112`) rather than this informational tracker.

## Official Sources Reviewed (`2026-12-28`)
- `https://nalsa.gov.in/` — National Legal Services Authority (NALSA)
- `https://nalsa.gov.in/legal-aid/` — NALSA Free Legal Aid (Section 12)
- `https://nalsa.gov.in/lsams/` — NALSA LSAMS Portal Reference
- `https://scourtapp.nic.in/lsams/grievance` — LSAMS NIC Endpoint (flagged `[CONFLICT]` against `nalsa.gov.in/lsams/`)
- `https://nalsa.gov.in/directory/` — NALSA State & District Directory
- `https://nalsa.gov.in/faqs/` — NALSA FAQs
- `https://www.indiacode.nic.in/` — India Code (LSA Act, 1987)
- `https://doj.gov.in/` — Department of Justice
- `https://services.ecourts.gov.in/ecourtindia_v6/` — eCourts Services Portal
- `https://districts.ecourts.gov.in/` — eCourts District Court Directory
- `https://legalservices.maharashtra.gov.in/` — Maharashtra SLSA
- `https://maharashtra.nalsa.gov.in/contact-us/` — Maharashtra Legal Services Contact Mirror (flagged `[CONFLICT]`)
- `https://kslsa.kar.nic.in/` — Karnataka SLSA
- `https://karnataka.nalsa.gov.in/district-legal-services-authority/` — Karnataka DLSA Directory Mirror
- `https://tamilnadu.nalsa.gov.in/contact-us/` — Tamil Nadu SLSA Contacts (flagged `[INCOMPLETE]`)
- `https://kerala.nalsa.gov.in/clinics/` — Kerala SLSA Clinics
- `https://delhi.nalsa.gov.in/directory/` — Delhi SLSA Directory Mirror (auto-flagged `[OUTDATED]` >180 days)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory (UP/other TLSC gap flagged `[UNAVAILABLE]`)
- `https://pgportal.gov.in/` — CPGRAMS
- `https://rtionline.gov.in/` — RTI Online Portal

## Verification Commands
```bash
npx vitest run src/features/publicLegalAidTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicLegalAidTracker src/learn/routes/public-legal-aid-eligibility-lawyer-assignment-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicLegalAidTracker src/learn/routes/public-legal-aid-eligibility-lawyer-assignment-tracker.js
npm run build
```
