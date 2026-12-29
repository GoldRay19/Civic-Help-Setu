# Public Procurement Contract Award Transparency and Citizen Query Tool (`#6950`)

## Route & Conflict-Free Registration
- **URL:** `/learn/public-procurement-contract-award-transparency-tool`
- **Auto-discovered route file:** [`src/learn/routes/public-procurement-contract-award-transparency-tool.js`](../src/learn/routes/public-procurement-contract-award-transparency-tool.js)
  - Automatically picked up by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`.
  - **Zero edits** were made to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale JSON files, eliminating merge conflicts with concurrent PRs.
- **Related existing Civic Help Setu tools (cross-linked, not duplicated):**
  - `/open-contracting`
  - `/tenders`
  - `/procurement-monitor`
  - `/tender-milestone-tracker`
  - `/municipal-contract-monitor`
  - `/learn/public-procurement-integrity-simulator`
  - `/learn/tender-clarification-amendment-history`
  - `/rti-request-design-studio`
  - `/learn/rti-application-transfer-first-appeal-checklist`
  - `/grievance-department-routing`

## Scope & Non-Impersonation Policy
This tool is strictly an **information and navigation aid**. It does **not**:
- operate as a government procurement portal or accept official bids/queries,
- issue, approve, modify, suspend, or cancel any contract award,
- provide a legal determination, audit finding, or guarantee of outcome,
- dispatch emergency services (for active safety hazards on public-works sites, direct residents to call `112`), or
- claim official confirmation for `user_entered` notes or `illustrative_sample` entries (`officiallyConfirmed: false`).

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-procurement-contract-award-transparency-tool.js` | Conflict-free route registration auto-discovered by `LearnRoutes.jsx`. |
| `src/features/publicProcurementAwardTool/schema.js` | Tier enums (`central`, `state`, `district`, `local_body`), local-body subtypes, procurement categories, value bands, query goals, data conditions, freshness thresholds, and structural validators. |
| `src/features/publicProcurementAwardTool/privacy.js` | Allowlisted HTTPS-only official URL validator, PII/credential/GPS/labeled-name detector and redactor, masked award reference validator, and CWE-1236 CSV formula neutralizer. |
| `src/features/publicProcurementAwardTool/catalog.js` | 12 state/union profiles, 24 allowlisted official procurement sources with `lastVerifiedDate` and `ruleVersion`, 7 contract award lifecycle stages, 10 status explanations, document checklist, 5-step safe escalation ladder, verified cross-links, and 3 illustrative samples. |
| `src/features/publicProcurementAwardTool/engine.js` | Deterministic freshness evaluation, jurisdiction routing planner (including Cantonment Board MoD/DGDE/eChhawani and Gram Panchayat eGramSwaraj distinctions), source filter, scope-safe summary aggregation, sanitized local entry builder, non-transmitted correction draft builder, RTI/query plain-text generator, and JSON/CSV exports. |
| `src/features/publicProcurementAwardTool/storage.js` | Versioned browser `localStorage` (`chs.public_procurement_award_tool.v1`) with corrupt-payload recovery and SSR/private-mode memory fallback. |
| `src/features/publicProcurementAwardTool/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy plus procurement transparency glossary. |
| `src/features/publicProcurementAwardTool/AwardToolPanels.jsx` | Point-of-use `SourceMetadataCard`, authority/pathway panel, stages & checklist panel, filterable sources directory, local query notebook & correction draft builder, and escalation/glossary panels. |
| `src/features/publicProcurementAwardTool/PublicProcurementAwardTool.jsx` | Main accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with skip link, single `<h1>`, keyboard `tablist` (`ArrowLeft`, `ArrowRight`, `Home`, `End`), language switcher, compact/print view, offline notice/simulation, and loading/error/retry states. |
| `src/features/publicProcurementAwardTool/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, 40px+ interactive targets, `prefers-reduced-motion`, and `@media print`. |

## Data Flow & Privacy Model
```text
Resident inputs (tier, state, local-body type, masked award ref, factual notes)
        │
        ▼
Client-side validation & redaction (privacy.js + engine.js)
  • Rejects raw phone numbers, 10+ digit IDs, and unmasked sensitive tokens in award refs
  • Redacts Aadhaar, PAN, email, UPI, phone, IFSC, bank accounts, OTP/password/secret,
    5+ decimal GPS coordinates, and labeled personal names
  • Validates all official links against ALLOWED_OFFICIAL_HOSTS (HTTPS-only)
  • Neutralizes CSV formula injection prefixes (=, +, -, @, \t, \r)
  • Separates `user_entered` (`officiallyConfirmed: false`) and `illustrative_sample`
        │
        ▼
Browser localStorage only (storage.js — memory fallback if unavailable)
  • Key: chs.public_procurement_award_tool.v1
  • Zero network requests, zero server persistence, zero automatic filing
```

## Source Maintenance Cadence
Every source record in `catalog.js` specifies:
- `authority` — issuing ministry, department, commission, or NIC portal authority
- `sourceUrl` — allowlisted `https:` government domain URL
- `lastVerifiedDate` — `YYYY-MM-DD` or `null` when pending review
- `geography` — jurisdiction coverage
- `ruleVersion` — procurement rule/portal snapshot tag
- `tier` — `central`, `state`, `district`, or `local_body`
- `fallbackChannel` — physical/offline verification route (notice board, State Tender Bulletin, PIO, Gram Sabha register)

Freshness states computed by `evaluateSourceFreshness()`:
- **Verified:** `<= 90` days old
- **Aging:** `91–180` days old (e.g., `src-dl-eproc`, `src-dgde`, `src-echhawani`, `src-gj-nprocure`, `src-as-tenders`)
- **Stale:** `> 180` days old (e.g., `src-up-etender`, `src-ka-eproc-legacy`)
- **Incomplete:** missing/pending `lastVerifiedDate` (e.g., `src-od-tenders`)
- **Conflicting:** diverging migrated portal records (e.g., `src-ka-kppp`)
- **Unavailable:** intermittently unreachable portal feed (e.g., `src-rj-eproc`)

Maintainers should re-verify every official source URL at least once every **180 days**, update `lastVerifiedDate` and `ruleVersion`, preserve accurate offline fallbacks, and retain transparent caution flags rather than hiding stale, conflicting, incomplete, or unavailable entries.

## Correction Reporting Workflow
1. Open **4. Local Query Notebook → Source Correction Report Draft (Non-Transmitted)**.
2. Select the `sourceId`, issue type (`outdated_url`, `wrong_authority`, `rule_update`, `missing_state_portal`, `conflicting_info`, or `unavailable_feed`), optional replacement `https://` `.gov.in` / `.nic.in` URL, and a factual description.
3. Click **Prepare Redacted Correction Draft**. `scanSensitiveText()` and `redactSensitiveText()` sanitize the text and generate JSON with `transmitted: false` and `issueRef: "#6950"`.
4. Review the redacted JSON locally and submit it manually as a GitHub issue referencing `#6950` and the `sourceId`.
5. Maintainers verify the official link, update `catalog.js`, bump `CATALOG_RULE_VERSION` when rules change, and re-run the verification suite below.

## Verification Commands
```bash
npx vitest run src/features/publicProcurementAwardTool src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicProcurementAwardTool src/learn/routes/public-procurement-contract-award-transparency-tool.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicProcurementAwardTool src/learn/routes/public-procurement-contract-award-transparency-tool.js
npm run build
```
