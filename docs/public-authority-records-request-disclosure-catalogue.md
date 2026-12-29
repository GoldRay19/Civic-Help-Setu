# Public Authority Records Request and Disclosure Catalogue (`#7508`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/public-authority-records-request-disclosure-catalogue`
  - Registry file: [`src/learn/routes/public-authority-records-request-disclosure-catalogue.js`](../src/learn/routes/public-authority-records-request-disclosure-catalogue.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero modifications** are required to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale files.
- **Related Civic Help Setu workflows (cross-linked, not duplicated):**
  - `/learn/public-records-retention-destruction-explorer`
  - `/learn/rti-application-transfer-first-appeal-checklist`
  - `/learn/rti-second-appeal-hearing-preparation`
  - `/provenance`

## Informational Guidance vs. Official Decision Boundary
This feature is strictly an **informational public-service catalogue and governance workbench**. It does **not**:
- submit RTI applications, appeals, or certified-copy requests,
- issue government decisions, exemptions, or legal advice, or
- collect passwords, OTPs, API keys, file uploads, Aadhaar/PAN, or unnecessary sensitive case details.

## Architecture Notes

### Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-authority-records-request-disclosure-catalogue.js` | Conflict-free auto-discovered `/learn` route entry. |
| `src/features/publicAuthorityRecordsCatalogue/schema.js` | Workflow stage enums, transition matrix, 6 RBAC roles, disclosure classes, review gates, uncertainty states, ambiguity types, and strict structural validators. |
| `src/features/publicAuthorityRecordsCatalogue/privacy.js` | Allowlisted HTTPS `.gov.in`/`.nic.in` URL validation, PII/secret/OTP/IFSC/UPI/case-ref redaction, credential-prompt blocker, upload-key stripper, masked role handles, and CWE-1236 CSV neutralization. |
| `src/features/publicAuthorityRecordsCatalogue/catalog.js` | Metadata, 4 jurisdiction configuration profiles, authority relationship model, guidance-vs-decision matrix, verified cross-links, glossary, and 8 seed records spanning all stages and uncertainty states. |
| `src/features/publicAuthorityRecordsCatalogue/engine.js` | Pure deterministic logic for freshness evaluation, uncertainty derivation, Separation of Duties (SoD), gate approvals, workflow transitions, ambiguity hold/resolution, version diffs, non-destructive rollback drafts, config updates, filtering, health metrics, request-prep checklists, redacted drafts, correction reports, and safe exports. |
| `src/features/publicAuthorityRecordsCatalogue/storage.js` | Consent-gated versioned browser `localStorage` (`chs.public_authority_records_catalogue.v1`) with pre-save redaction, schema re-validation, corrupt-payload recovery, and SSR/memory fallback. |
| `src/features/publicAuthorityRecordsCatalogue/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/publicAuthorityRecordsCatalogue/CataloguePanels.jsx` | Accessible modular UI panels for Catalogue Explorer, Authority & Review Workbench, Version History, Jurisdiction & Roles, Draft Intake / Correction Report, and Glossary. |
| `src/features/publicAuthorityRecordsCatalogue/PublicAuthorityRecordsCatalogue.jsx` | Main responsive page reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tab navigation, role switcher, language toggle, offline banner, consent controls, compact print toggle, and live announcements. |
| `src/features/publicAuthorityRecordsCatalogue/workspace.css` | Mobile-first responsive CSS, high-contrast `:focus-visible`, non-color-only badges, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`. |

### Workflow State Machine
```mermaid
flowchart LR
  catalog_entry["Catalogued Draft"] --> authority_verification["Authority Verification"]
  authority_verification --> source_provenance_check["Source Provenance Check"]
  source_provenance_check --> disclosure_ready["Disclosure Ready"]
  disclosure_ready --> published_catalogue["Published (Informational)"]
  authority_verification --> ambiguity_review["Ambiguity Review Hold"]
  source_provenance_check --> ambiguity_review
  disclosure_ready --> ambiguity_review
  published_catalogue --> ambiguity_review
  ambiguity_review --> authority_verification
  ambiguity_review --> source_provenance_check
  ambiguity_review --> disclosure_ready
  authority_verification --> changes_requested["Changes Requested"]
  source_provenance_check --> changes_requested
  disclosure_ready --> changes_requested
  ambiguity_review --> changes_requested
  changes_requested --> catalog_entry
  changes_requested --> authority_verification
  published_catalogue --> superseded["Superseded"]
  published_catalogue --> archived["Archived"]
  superseded --> archived
  archived --> catalog_entry
```

### Roles & Authority Relationships
- **Authority chain per record:** Holding Public Authority → Nodal PIO / Records Desk (role title only) → First Appellate Authority (FAA) Office → Oversight Commission / Archive Body (CIC / SIC / National Archives).
- **Governance roles (masked handles only):**
  1. `catalogue_contributor` (`CAT-01`, L1) — Drafts candidate entries; cannot approve gates or publish.
  2. `authority_steward` (`PIO-MAP-02`, L2) — Maintains authority mappings; blocked by SoD from approving gates on self-owned entries.
  3. `source_verifier` (`REV-SRC-03`, L3) — Verifies allowlisted HTTPS official links, source dates, and freshness.
  4. `ambiguity_reviewer` (`REV-AMB-04`, L3) — Triages conflicts, overlaps, and exemption ambiguity; records resolutions/caveats.
  5. `accessibility_privacy_reviewer` (`REV-A11Y-05`, L4) — Checks plain language, privacy-by-design, and boundary disclaimers.
  6. `catalogue_publisher` (`PUB-06`, L5) — Publishes verified guidance, accepts caveat-backed notices, edits jurisdiction config, and opens non-destructive rollback drafts.

### Privacy-by-Design Guarantees
- Zero data leaves the browser; no network requests, API calls, or file uploads.
- Zero `localStorage` writes prior to explicit opt-in consent; withdrawing consent purges stored data.
- Reuses `redactPersonalData`, `redactSecrets`, `stripUrlForSharing` (`src/utils/dataMinimization.js`) and `safeHttpUrl`, `sanitizePlainText` (`src/utils/safeContent.js`).
- Blocks credential-request prompts (passwords, OTPs, PINs, Aadhaar/PAN prompts).
- Neutralizes spreadsheet formulas in CSV audit exports (CWE-1236).

## Configuration Guidance
1. Open **4. Jurisdiction & Roles** while switched to **Catalogue Publishing Steward (`PUB-06`)**.
2. Adjust per-tier policy limits:
   - `maxFreshnessDays` (`30–365` days; default `180` Central/State, `150` District, `120` Local Body). Any `verified` source older than this threshold is automatically downgraded to `[OUTDATED]`.
   - `referenceResponseDays` (`1–90` days; non-binding informational reference only).
   - `oversightBody` and `offlineChannelNote`.
3. Every official source in `catalog.js` must use an HTTPS `.gov.in` or `.nic.in` host and specify `sourceDate`, `lastVerifiedAt`, `ruleVersion`, `geography`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
4. Do not fabricate state-specific fees or portal coverage — mark gaps `[INCOMPLETE]`, conflicts `[CONFLICT]`, unreachable links `[UNAVAILABLE]`, and demo records `[DEMO]`.

## Official Sources Referenced (`2026-12-29`)
- `https://cic.gov.in/sites/default/files/RTI-Act_English.pdf` — RTI Act, 2005
- `https://dopt.gov.in/` — Department of Personnel and Training
- `https://rtionline.gov.in/` — Central RTI Online Portal
- `https://dsscic.nic.in/online-appeal-application/onlineappealapplication` — CIC Second Appeal Portal
- `https://nationalarchives.nic.in/` — National Archives of India
- `https://darpg.gov.in/` — DARPG
- `https://www.indiacode.nic.in/` — India Code
- `https://sic.maharashtra.gov.in/` — Maharashtra State Information Commission
- `https://upsic.up.gov.in/` — Uttar Pradesh State Information Commission
- `https://www.kic.gov.in/` — Karnataka Information Commission
- `https://rtionline.delhi.gov.in/` — NCT of Delhi RTI Online Portal (flagged `[OUTDATED]`)
- `https://bbmp.gov.in/` — BBMP Official Portal (illustrative ULB, `[UNAVAILABLE]`/`[DEMO]`)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal Directory
- `https://nalsa.gov.in/` — National Legal Services Authority

## Automated & Manual Verification Steps
### Automated Commands
```bash
npx vitest run src/features/publicAuthorityRecordsCatalogue src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicAuthorityRecordsCatalogue src/learn/routes/public-authority-records-request-disclosure-catalogue.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicAuthorityRecordsCatalogue src/learn/routes/public-authority-records-request-disclosure-catalogue.js
npm run build
```

### Manual Verification Checklist
1. Open `/learn/public-authority-records-request-disclosure-catalogue` and confirm the scope banner clearly distinguishes informational guidance from official decisions/submissions.
2. Verify `[VERIFIED]`, `[OUTDATED]`, `[CONFLICT]`, `[INCOMPLETE]`, `[UNAVAILABLE]`, `[AMBIGUOUS]`, and `[DEMO]` badges are readable without relying on color alone.
3. Filter by tier/class/stage/uncertainty and test an unmatched search to confirm the empty state renders cleanly.
4. Select `CAT-STA-AMB-003`, inspect the authority relationship chain and official links (`target="_blank" rel="noopener noreferrer"`), and test role switching (`PUB-06` vs. `CAT-01` vs. `REV-AMB-04`) to verify Separation of Duties blocks self-approval.
5. In **3. Version History**, inspect field-level diffs, open a non-destructive rollback draft as `PUB-06`, and export the CWE-1236-safe CSV audit log.
6. In **5. Add Draft / Report**, confirm non-`.gov.in` URLs and credential prompts are blocked, and verify local redacted draft generation strips phone/email/IDs.
7. Toggle **Save locally (opt-in)**, reload the page to confirm persistence, then click **Withdraw consent & purge saved data** and verify `localStorage` is cleared.
8. Test keyboard tab navigation (`ArrowLeft` / `ArrowRight` / `Home` / `End`), Hindi language switch, mobile viewport responsiveness, and print preview (`Print-Compact View`).
