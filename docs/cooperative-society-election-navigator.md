# Cooperative Society Election Notice & Voter Roll Correction Navigator (`#6220`)

## Route & Architecture
- **Auto-discovered route:** `/learn/cooperative-society-election-navigator`
  - Registry file: [`src/learn/routes/cooperative-society-election-navigator.js`](../src/learn/routes/cooperative-society-election-navigator.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`, avoiding edits to `src/App.jsx`, shared navigation, or shared locale files so parallel PRs do not conflict.
- **Feature directory:** [`src/features/cooperativeSocietyElectionNavigator/`](../src/features/cooperativeSocietyElectionNavigator/)
  - `catalog.js` — Verified official registrar/statutory references, jurisdiction definitions, Election Officer contact locator guide, omission & inaccurate-entry correction checklists, source-linked glossary, and clearly labeled illustrative demo notices.
  - `navigatorEngine.js` — Pure validation, URL safety check, strict ISO date parsing, freshness/staleness evaluation (exact 180-day boundary), inclusive objection-window status evaluation, overlapping society-name normalization & detection, filtering, version-chain lineage, Election Officer change detection, statutory vs. bylaw splitting, checklist validation, PII redaction, and printable plain-text note generation.
  - `storage.js` — Local-only browser persistence (`localStorage` with safe in-memory fallback for SSR or restricted browsers). No membership records are uploaded and no file upload control exists.
  - `CooperativeSocietyElectionNavigator.jsx` — Accessible, responsive, keyboard-navigable React workspace with loading, empty, error, stale-data, and unavailable-source states.
  - `navigator.css` — Mobile-first responsive styles, high-contrast `:focus-visible` outlines, reduced-motion handling, and `@media print` styling.

## Data Provenance & Transparency
Every record carries explicit `dataKind`, `jurisdiction` / `jurisdictionLabel`, `officialSourceUrl`, `publicationDate`, `effectiveDate`, and `lastVerifiedDate`.

### Authoritative Official References (`dataKind: 'official_reference'`)
| Reference | Authority / Jurisdiction | Official Source URL | Publication Date | Effective Date | Last Verified |
| --- | --- | --- | --- | --- | --- |
| Ministry of Cooperation Portal | Ministry of Cooperation, GoI (National) | `https://www.cooperation.gov.in` | 2021-07-06 | 2021-07-06 | 2026-12-26 |
| MSCS Act, 2002 Repository | Ministry of Cooperation, GoI (Central/Multi-State) | `https://www.cooperation.gov.in/en/mscs-act-2002` | 2002-07-03 | 2002-08-19 | 2026-12-26 |
| CRCS & Co-operative Election Authority | CRCS / CEA (Central/Multi-State) | `https://crcs.gov.in` | 2023-08-03 | 2023-08-03 | 2026-12-26 |
| Maharashtra SCEA | Maharashtra State Cooperative Election Authority | `https://scea.maharashtra.gov.in/` | 2014-09-11 | 2014-09-11 | 2026-12-26 |
| Delhi RCS | Registrar of Cooperative Societies, NCT of Delhi | `https://rcs.delhi.gov.in` | 2007-10-19 | 2007-10-19 | 2026-12-26 |
| Karnataka Dept. of Co-operation | Department of Co-operation, Karnataka | `https://sahakaradarpan.karnataka.gov.in` | 2013-02-11 | 2013-02-11 | 2026-04-10 |

### Illustrative Demonstration Notices (`dataKind: 'illustrative_demo'`)
Notice entries in `ELECTION_NOTICES` are fictional demonstration records used to test and demonstrate real edge cases without inventing government rulings or personal contact details:
- **Overlapping society names:** `MH-HSG-2026-101-V2` (*Sunrise Cooperative Housing Society Ltd.*, Pune) and `DL-HSG-2026-205-V1` (*Sunrise Cooperative Housing Society Limited*, Delhi) — disambiguated by registration number, jurisdiction, and district/ward.
- **Revised voter lists & Election Officer change:** `MH-HSG-2026-101-V1` → `MH-HSG-2026-101-V2` (extended objection window, updated draft/final voter list dates, postponed polling date, officer order changed from `DEMO/RO/PN/2026/09` to `DEMO/RO/PN/2026/44`). Also `MH-BNK-2026-508-V1` (officer replacement order).
- **Postponement chain:** `CRCS-MSCS-2026-301-V1` → `CRCS-MSCS-2026-301-V2`.
- **Unreadable scan attachment:** `DL-HSG-2026-205-V1` (`attachmentStatus: 'unreadable_scan'`).
- **Missing attachment & stale data (>180 days):** `KA-PACS-2026-412-V1` (`lastVerifiedDate: '2026-04-10'`, `attachmentStatus: 'missing_attachment'`).
- **Unavailable upstream source:** `UNIDX-CON-2026-999-V1` (`sourceStatus: 'unavailable'`, `attachmentStatus: 'broken_link'`).

## Privacy & Non-Legal-Advice Safeguards
- No personal phone numbers, personal emails, Aadhaar/PAN values, or private membership records are stored in the catalog.
- No file upload inputs exist anywhere in this feature.
- Local notes stay in browser `localStorage` (or memory fallback) and are never sent to any server.
- Printable/copied/downloaded preparation notes run through `redactPrivateText()` to mask emails, 10-digit phones, 12-digit ID numbers, PANs, membership/folio/share refs, and flat/unit numbers.
- Disclaimers explicitly note that this tool is not legal advice, does not adjudicate eligibility, and does not constitute an official filing.

## Editorial Review Responsibilities & Maintenance Expectations
1. **Review cadence (at least every 180 days):**
   - Check every `officialSourceUrl` in `REGISTRAR_JURISDICTIONS`, `OFFICIAL_REFERENCES`, and `ELECTION_GLOSSARY` for reachability and current deep-link accuracy.
   - Update `lastVerifiedDate` **only** after actually verifying the live source page.
   - Records older than `STALE_VERIFICATION_DAYS` (180 days) are automatically flagged as stale in the UI.
2. **Updating amended or superseded notices:**
   - Never silently overwrite an older notice version.
   - Set the previous version to `revisionStatus: 'superseded'` with `supersededById: '<new-id>'`.
   - Add the new version with incremented `version`, `revisionStatus: 'revised'`, `supersedesId: '<old-id>'`, accurate `changeType`, `changeSummary`, `publicationDate`, `effectiveDate`, and `lastVerifiedDate`.
3. **Election Officer updates:**
   - Do not store personal phone numbers or personal email addresses.
   - Record only official designation, appointment order reference, appointed date, and `previousDesignation` / `changedFromOrderRef` when replaced.
4. **Adding real published notices:**
   - Use `dataKind: 'official_reference'` only when dates, objection window text, and submission channels are copied verbatim from a verified official notice with a working `https://` source URL.

## Verification Commands
```bash
npx vitest run src/features/cooperativeSocietyElectionNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/cooperativeSocietyElectionNavigator src/learn/routes/cooperative-society-election-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/cooperativeSocietyElectionNavigator src/learn/routes/cooperative-society-election-navigator.js
npm run build
```
