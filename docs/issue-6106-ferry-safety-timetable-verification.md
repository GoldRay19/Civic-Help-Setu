# Public Ferry Service Safety Notice and Seasonal Timetable Verification (`#6106`)

## Overview & Reuse Decision
Rather than creating a duplicate ferry route or touching shared app-wide navigation files (`src/App.jsx`, `src/components/Navbar.jsx`), this implementation extends the existing ferry workspace at `/learn/ferry-timetable-seasonal-suspension` and links to it directly from the existing navbar-listed `/public-ferry-disruption-board` page.

### Modified & Added Files
- **Route registry:** [`src/learn/routes/ferry-timetable-seasonal-suspension.js`](../src/learn/routes/ferry-timetable-seasonal-suspension.js) (auto-discovered by `src/learn/LearnRoutes.jsx`)
- **Feature module:** [`src/features/5569-ferry-timetable-seasonal-suspension/`](../src/features/5569-ferry-timetable-seasonal-suspension/)
  - `schemas.js` — Jurisdiction tiers, verification statuses, data kinds, role permissions, safe URL check, ISO date check, PII detection/redaction, and strict provenance validation (reusing `src/utils/safeContent.js` and `src/utils/dataMinimization.js`).
  - `catalog.js` — Verified top-level Indian maritime/inland waterway authority references (`official_reference`), 5-tier jurisdiction rules (`national`, `state`, `district`, `municipal`, `agency`), illustrative demo route/notice records exercising all review flags, guided citizen steps, required-vs-optional evidence checklist, and plain-language glossary.
  - `translations.js` — Multilingual-ready UI strings (`en`, `hi`, `mr`) with clean fallback to English.
  - `engine.js` — Preserves existing `getProgress`, `matchesQuery`, and `buildRecord` exports while adding freshness evaluation, duplicate detection, conflict detection, review-flag classification, jurisdiction grouping, cycle-safe version chains, role-gated reviewer notes, record validation/addition, auditable change history, and printable summary generation.
  - `storage.js` — Offline-first `localStorage` persistence with automatic in-memory fallback for checklist progress, draft recovery, personal notes, and local reviewer preview records.
  - `WorkspaceParts.jsx` — Modular UI cards and panels (`StatusBadge`, `DataKindBadge`, `ProvenanceMeta`, `RouteCard`, `NoticeVersionPanel`, `JurisdictionSection`, `ReviewerDesk`).
  - `Workspace.jsx` — Accessible, responsive workspace page with keyboard-navigable tabs, filters, loading/empty/offline/retry/error states, multilingual switcher, role preview switcher, draft recovery, PII warnings, and printable summary preview (reusing `src/utils/formDraft.js`).
  - `workspace.css` — Mobile-first responsive CSS, high-contrast focus outlines, `prefers-reduced-motion`, and print stylesheet.
  - Tests: `schemas.test.js`, `engine.test.js`, `Workspace.ssr.test.jsx`, `Workspace.test.jsx`.
- **Discoverability cross-link:** [`src/pages/PublicFerryDisruptionBoardPage.jsx`](../src/pages/PublicFerryDisruptionBoardPage.jsx) links directly to `/learn/ferry-timetable-seasonal-suspension` so residents arriving via the existing Navbar link can discover the safety-notice and seasonal timetable verification workspace.

## Data Provenance & Transparency
Every record carries an explicit `dataKind`:
- `official_reference` — Top-level official government portals only (`iwai.nic.in`, `shipmin.gov.in`, `swtd.kerala.gov.in`, `mahammb.maharashtra.gov.in`, `ports.goa.gov.in`, `wbtc.co.in`, `ndma.gov.in`). No invented phone numbers, fees, deadlines, SLAs, or personal contact emails.
- `illustrative_demo` — Clearly labelled demonstration route and notice records exercising verified, superseded, stale, conflicting, incomplete, and unavailable states.
- `user_note` — Citizen-entered drafts and personal notes, always labelled unverified and never presented as official status.

## Freshness Thresholds & Review Workflow
- Safety notices: stale after **30 days** since `lastVerifiedAt`.
- Route/timetable records: stale after **90 days** since `lastVerifiedAt`.
- Official authority references: stale after **180 days** since `lastVerifiedAt`.
- Never overwrite historical versions silently. Keep replaced records with `verificationStatus: 'superseded'` and `supersededById: '<new-id>'`, and link the replacement via `supersedesId: '<old-id>'`.
- Record reviewer checks with the reason and decision flag; entries are stored in the auditable change log.

## Privacy & Security Safeguards
- Automatic redaction via `src/utils/dataMinimization.js` plus OTP/PIN/password/IFSC/bank-account redaction patterns.
- Safe HTTP/HTTPS link filtering via `src/utils/safeContent.js` (blocks `javascript:`, `data:`, `ftp:`, and embedded credentials).
- No passwords, OTPs, Aadhaar/PAN numbers, or bank credentials are requested or committed in fixtures.
- Client-side role preview (`citizen` vs `reviewer`) clearly states it is a local preview, not government authentication.

## Verification Commands
```bash
npx vitest run src/features/5569-ferry-timetable-seasonal-suspension src/learn/LearnRoutes.test.jsx
npx eslint src/features/5569-ferry-timetable-seasonal-suspension src/learn/routes/ferry-timetable-seasonal-suspension.js src/pages/PublicFerryDisruptionBoardPage.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/5569-ferry-timetable-seasonal-suspension src/learn/routes/ferry-timetable-seasonal-suspension.js src/pages/PublicFerryDisruptionBoardPage.jsx
npm run build
```
