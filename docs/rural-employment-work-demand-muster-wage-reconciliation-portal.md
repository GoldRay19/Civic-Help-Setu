# State Rural Employment Work Demand, Muster Roll and Wage Delay Reconciliation Portal (`#5796`)

An independent, jurisdiction-isolated, privacy-by-design transparency and preparation module mounted at:

`/learn/rural-employment-work-demand-muster-wage-reconciliation-portal`

Auto-discovered via `src/learn/LearnRoutes.jsx` with zero edits to `src/App.jsx` or existing feature modules.

## Primary Citizen Journeys

1. **Explore jurisdiction-isolated disclosures**: Filter by State / UT (authority boundary), District, and Block/Local Body without mixing records from different authorities; inspect publication dates, last-verified timestamps, completeness warnings, conflicting disclosures, and non-live audit trails.
2. **Verify notice provenance & version changes**: Filter official notices across `active`, `superseded`, and `withdrawn` lifecycle states and compare versions side by side (e.g., MGNREGA Act, 2005 vs VB-G RAM G Act, 2025 commencement note).
3. **Prepare a local-only reconciliation draft**: Complete a 4-step workflow covering jurisdiction & track, work-demand facts, muster-roll & wage observations, and review/export (TXT, JSON, or print-friendly view). Interrupted sessions recover from local browser storage with an explicit resume or start-fresh choice.
4. **Review accessible visual summaries**: Inspect SVG + tabular breakdowns of freshness status, record types, completeness, and lifecycle states without estimating unavailable fields.
5. **Stage role-aware public-notice updates (local preview)**: Switch preview roles (`Citizen Contributor`, `District Reviewer`, `State Portal Admin`) to validate HTTPS official source links, flag duplicates, block PII, and test role-gated transitions with auditable event history.

## Participating Departments & Boundaries

- **Central**: Ministry of Rural Development / DoRD (`https://nrega.dord.gov.in/`, `https://dord.gov.in/`), Press Information Bureau (`https://www.pib.gov.in/`).
- **State / Independent Audit**: Kerala LSGD & MGNSASK, Tamil Nadu TNRD, Odisha PR&DW, Rajasthan RD&PR, Maharashtra EGS & RD, Andhra Pradesh PR&RD / DWMA (standalone SSAAT link marked unavailable in allowlist).
- **Civic Help Setu boundaries**:
  - **Not** affiliated with MoRD, any State department, Social Audit Unit, or District Ombudsperson.
  - **Does not** file applications, approve claims, query live Job Card / e-MR / FTO / PFMS databases, or calculate binding rupee wage entitlements or delay compensation.
  - **Reuses** shared repository helpers (`src/utils/safeContent.js`, `src/utils/dataMinimization.js`, `src/utils/printHtml.js`) and existing rural employment catalog/privacy/freshness modules (`src/features/publicEmploymentGuaranteeGuide/`). Cross-links `/learn/public-employment-guarantee-job-card-wage-delay-guide`, `/mgnrega-evidence`, and `/learn/social-audit-finding-follow-up-corrective-action-register`.

## Data Ownership, Update Cadence & Source Verification

| Artifact | Owner | Cadence | Verification Rule |
| --- | --- | --- | --- |
| Statutory framework & portal allowlist | Civic Help Setu Maintainers | Every 90 days or on Gazette/PIB update | Allow only verified HTTPS `.gov.in` / `.nic.in` hosts in `ALLOWED_OFFICIAL_HOSTS` |
| State-level notices & transition circulars | Regional Maintainers / Contributors | Every 60–90 days | Leave `publicationDate` / `lastVerifiedDate` as `null` (`Unavailable`) until checked directly on official portal |
| Superseded / withdrawn notices | State Portal Admin maintainers | Event-driven | Never delete silently; mark `lifecycleState: 'superseded'` or `'withdrawn'` with reason and replacement ID |
| Citizen workflow drafts & local review queue | Citizen's own browser | Real-time local save | Never transmitted to any backend server; PII redacted on save/export; clearable via **Clear local data** |

### Maintenance Responsibilities

1. Re-verify stale records past `reviewCycleDays` directly against official portals.
2. When conflicting secondary disclosures appear (e.g., Rajasthan extra-day top-up summaries), set `conflictNote` explicitly and direct residents to confirm in writing with the Block Programme Officer.
3. Never commit real citizen personal data, full Job Card IDs, Aadhaar, PAN, phone numbers, emails, bank account numbers, or credentials into fixtures or tests.
4. Preserve previous document versions inside `versions[]` so side-by-side diffs remain auditable.

## File Map (Zero-Conflict Scope)

| File | Responsibility |
| --- | --- |
| `src/learn/routes/rural-employment-work-demand-muster-wage-reconciliation-portal.js` | Auto-discovered Learn route entry |
| `src/features/ruralEmploymentReconciliationPortal/schemas.js` | Data models, enums, role-transition matrix, audit/record/document/workflow validators |
| `src/features/ruralEmploymentReconciliationPortal/catalog.js` | Participating departments, authority registry, versioned notices, synthetic disclosure records (with stale, incomplete, conflicting, unavailable, superseded, withdrawn cases) |
| `src/features/ruralEmploymentReconciliationPortal/engine.js` | Jurisdiction isolation, search/facets/sort/pagination, freshness adapter, audit timeline builder, version diff engine, duplicate detector, role transitions, summary metrics, safe TXT/CSV/JSON exports |
| `src/features/ruralEmploymentReconciliationPortal/storage.js` | SSR-safe, privacy-guarded `localStorage` persistence with memory fallback and interrupted-session recovery |
| `src/features/ruralEmploymentReconciliationPortal/translations.js` | English (`en` reviewed), Hindi (`hi` draft), Marathi (`mr` draft) plain-language strings |
| `src/features/ruralEmploymentReconciliationPortal/PortalPanels.jsx` | Directory, Documents/Diff, Workflow, Summary, and Admin Review panels |
| `src/features/ruralEmploymentReconciliationPortal/RuralEmploymentReconciliationPortal.jsx` | Main workspace shell with ARIA tabs, offline/loading/error/retry states, language switcher, clear local data |
| `src/features/ruralEmploymentReconciliationPortal/portal.css` | Responsive mobile-first, high-contrast, `prefers-reduced-motion`, and `@media print` styles |
| `src/features/ruralEmploymentReconciliationPortal/*.test.{js,jsx}` | Schema/privacy, engine, storage, integration, and SSR/route discovery tests |

## Manual Verification Checklist

- [ ] **Mobile layout (~375px)**: Filter grids, document comparison tables (horizontal scroll container), workflow stepper, and buttons fit without horizontal page overflow.
- [ ] **Keyboard-only navigation**: Skip link reaches `#rerp-main`; `ArrowLeft`/`ArrowRight`/`Home`/`End` move between tabs; focus rings remain visible across all controls and `<summary>` disclosures.
- [ ] **Screen-reader labels**: Single `<h1>`; all inputs linked via `<label htmlFor>`; errors announced with `aria-invalid` + `role="alert"`; status changes announced via `aria-live="polite"`; SVG charts include descriptive `aria-label` plus companion HTML tables.
- [ ] **External-link safety**: Only verified HTTPS `.gov.in` / `.nic.in` links render as `<a>` with `target="_blank" rel="noopener noreferrer"` and hostname indicators; unavailable links render plain text.
- [ ] **Source freshness**: Stale, unverified, incomplete, conflicting, unavailable, superseded, and withdrawn notices display distinct text badges (never color alone) with explicit escalation guidance.
- [ ] **Print-friendly view**: Print preview hides navigation/controls cleanly and avoids splitting record cards across pages.

## Verification Commands

```bash
npx vitest run src/features/ruralEmploymentReconciliationPortal src/learn/LearnRoutes.test.jsx
npx eslint src/features/ruralEmploymentReconciliationPortal src/learn/routes/rural-employment-work-demand-muster-wage-reconciliation-portal.js
npm run lint:security
npm run build
```
