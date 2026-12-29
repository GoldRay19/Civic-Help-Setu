# Municipal Budget, Ward Works and Expenditure Tracking Explorer (`#6951`)

## Route & Conflict-Free Registration
- **URL:** `/learn/municipal-budget-ward-works-expenditure-tracking-explorer`
- **Auto-discovered route file:** [`src/learn/routes/municipal-budget-ward-works-expenditure-tracking-explorer.js`](../src/learn/routes/municipal-budget-ward-works-expenditure-tracking-explorer.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale JSON files.
- **Related existing Civic Help Setu tools (cross-linked, not duplicated):**
  - `/ward-works-explorer`
  - `/learn/ward-budget-detective`
  - `/learn/community-budget-assembly`
  - `/learn/public-procurement-integrity-simulator`
  - `/municipal-contract-monitor`
  - `/learn/rti-application-transfer-first-appeal-checklist`
  - `/rti-request-design-studio`
  - `/grievance-department-routing`
  - `/learn/grievance-transfer-continuity-graph`

## Scope & Non-Impersonation Policy
This workflow is strictly an **information and navigation aid**. It does **not**:
- prepare, sanction, audit, approve, or certify municipal budgets, tenders, or expenditure records,
- act as a government service, legal determination, or guarantee of administrative outcome,
- dispatch emergency services (immediate public-safety hazards such as collapsed trenches or live cables direct users to `112` and municipal emergency control rooms), or
- claim official confirmation for `user_entered` notes or `illustrative_sample` entries.

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/municipal-budget-ward-works-expenditure-tracking-explorer.js` | Conflict-free route registration auto-discovered by `LearnRoutes.jsx`. |
| `src/features/municipalBudgetWardWorksExplorer/schema.js` | Governance tier enums (`central`, `state`, `district`, `local_body`), local-body types, budget heads, work categories, status enums, freshness thresholds, and metadata/entry validators. |
| `src/features/municipalBudgetWardWorksExplorer/privacy.js` | Allowlisted HTTPS-only official URL validator, PII/credential/GPS/party-name detection & redaction, masked work/tender reference validator, and CWE-1236 CSV neutralization. |
| `src/features/municipalBudgetWardWorksExplorer/catalog.js` | 12 state/UT profiles, 24 official HTTPS sources with `lastVerifiedDate` and `ruleVersion`, 5 budget heads, 6 work categories, 7 process stages, 9 status explanations, document checklist, 5-step escalation ladder, verified cross-links, and 3 illustrative samples. |
| `src/features/municipalBudgetWardWorksExplorer/engine.js` | Deterministic freshness evaluation, jurisdiction routing planner (including Cantonment Board MoD/DGDE and peri-urban Panchayat/eGramSwaraj handling), source filtering, scope-safe summary aggregation, sanitized local tracking entry builder, non-transmitted correction draft builder, and JSON/CSV/TXT exports. |
| `src/features/municipalBudgetWardWorksExplorer/storage.js` | Versioned browser `localStorage` (`chs.municipal_budget_ward_works_explorer.v1`) with corrupt-payload recovery and SSR/private-mode memory fallback. |
| `src/features/municipalBudgetWardWorksExplorer/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy plus municipal budget glossary. |
| `src/features/municipalBudgetWardWorksExplorer/ExplorerPanels.jsx` | Point-of-use `SourceMetadataCard`, pathway finder, document checklist & lifecycle/status panels, filterable sources directory, local tracker & correction draft builder, and escalation/glossary panels. |
| `src/features/municipalBudgetWardWorksExplorer/MunicipalBudgetWardWorksExplorer.jsx` | Main accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), language switcher, offline banner, compact/print toggle, and loading/error/retry states. |
| `src/features/municipalBudgetWardWorksExplorer/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

## Data Flow & Privacy Guarantees
```text
Resident inputs (jurisdiction choices, masked work/tender ref, factual notes)
        │
        ▼
Client-side validation & redaction (privacy.js + engine.js)
  • Rejects raw phone, Aadhaar-like 12-digit IDs, PAN, and long unmasked references
  • Redacts Aadhaar, PAN, email, UPI, phone, IFSC, bank account, OTP/password,
    5+ decimal GPS coordinates, and labeled individual names
  • Neutralizes CSV formula prefixes (=, +, -, @, \t, \r)
  • Keeps non-comparable budget scopes separated (CapEx vs. OpEx vs. tied grants)
        │
        ▼
Browser localStorage only (storage.js — memory fallback if unavailable)
  • Key: chs.municipal_budget_ward_works_explorer.v1
  • Zero network requests, zero backend storage, zero telemetry payload
  • Strict provenance separation: `user_entered` (`officiallyConfirmed: false`) vs. `illustrative_sample`
```

All official links are validated against `ALLOWED_OFFICIAL_HOSTS` using `safeHttpsUrl()` (HTTPS-only, no credentials, no localhost, no IP literals, no URL shorteners).

## Source Maintenance Cadence
Every source entry in `catalog.js` records:
- `authority` (issuing ministry, department, commission, or municipal body)
- `sourceUrl` (allowlisted `https:` government URL)
- `lastVerifiedDate` (`YYYY-MM-DD` or `null` when pending review)
- `geography` (jurisdiction scope)
- `ruleVersion` (scheme/circular snapshot tag)
- `tier` (`central`, `state`, `district`, or `local_body`)
- `fallbackChannel` (offline/physical office inspection route)

Freshness thresholds evaluated by `evaluateSourceFreshness()`:
- **Verified:** `<= 90` days old
- **Aging:** `91–180` days old (e.g., `src-dl-mcd`, `src-as-udd`)
- **Stale:** `> 180` days old (e.g., `src-up-udd`)
- **Incomplete:** missing/pending `lastVerifiedDate` (e.g., `src-od-hudd`)
- **Conflicting:** diverging figures across portals (e.g., `src-ka-eproc`)
- **Unavailable:** intermittently unreachable portal feed (e.g., `src-rj-lsg`)

Maintainers should re-verify every official link at least every **180 days**, update `lastVerifiedDate` and `ruleVersion`, keep offline fallbacks accurate, and keep transparent caution flags visible instead of hiding incomplete, conflicting, or stale records.

## Correction Reporting Workflow
1. Open **Tab 4: Local Tracker & Corrections → Source Correction Report Draft**.
2. Choose the `sourceId`, issue type (`outdated_url`, `wrong_authority`, `rule_update`, `missing_district`, or `conflicting_info`), optional official `https://` `.gov.in`/`.nic.in` replacement URL, and a factual description.
3. Click **Prepare Redacted Correction Draft**. `scanSensitiveText()` and `redactSensitiveText()` strip sensitive data and output JSON with `transmitted: false`.
4. Review the redacted JSON and file it manually as a GitHub issue referencing `#6951` and the `sourceId`.
5. Maintainers verify against the official `.gov.in`/`.nic.in` portal, update `catalog.js`, bump `CATALOG_RULE_VERSION` when appropriate, and re-run the verification suite below.

## Verification
```bash
npx vitest run src/features/municipalBudgetWardWorksExplorer src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalBudgetWardWorksExplorer src/learn/routes/municipal-budget-ward-works-expenditure-tracking-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalBudgetWardWorksExplorer src/learn/routes/municipal-budget-ward-works-expenditure-tracking-explorer.js
npm run build
```
