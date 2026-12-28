# Public Utility Outage Correlation & Multi-Department Incident Dashboard (#6963)

## Overview & Scope Boundaries
This feature adds a jurisdiction-aware, accessible, privacy-minimized civic workflow at:

- `/learn/public-utility-outage-correlation-dashboard`

It helps residents:
1. Understand overlapping and cascading outages across **electricity, municipal water, piped natural gas (PNG), drainage/sewage, streetlighting, and telecom/broadband**.
2. Separate **Central, State/UT, District, and Local-Body** responsibilities accurately — without blending incompatible rules.
3. View **authority, official HTTPS source URL, last-verified date, geography, rule version, and freshness badge** inline at the point of use.
4. Recognize **incomplete, conflicting, unavailable, or outdated (>90 days)** data transparently.
5. Prepare a **document checklist** and a **PII-redacted multi-department incident summary** locally before contacting official channels.
6. Find **safe escalation routes** from field/ward desks up to nodal officers, District DDMA (1077), statutory CGRF/ombudsmen, and CPGRAMS.

**Explicit Non-Goals:** Civic Help Setu is an information and navigation aid only. It is **not** a government service, legal determination, live outage feed, ticket-submission integration, emergency dispatch system, or guarantee of restoration or compensation. Active life-safety emergencies must go directly to official numbers (`112`, `1906`, `1912`, `1916`).

---

## Architecture (Zero-Conflict Modular Route)
Auto-discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`, avoiding edits to shared files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `locales/*.json`, or `api/[...path].js`):

| Path | Responsibility |
| --- | --- |
| `src/learn/routes/public-utility-outage-correlation-dashboard.js` | Lazy route registration under `/learn/*`. |
| `src/features/publicUtilityOutageCorrelation/catalog.js` | Structured jurisdiction tiers, state profiles (`IN-DL`, `IN-UP`, `IN-KA`, `IN-MH`, `IN-UNINDEXED`), official source registry with provenance fields, process stages, status legend, escalation ladder, glossary, and **clearly labeled synthetic incident scenarios**. Reuses `EMERGENCY_SAFETY_GUIDANCE`, `UPPCL_DISCOMS`, and `WATER_BOARD_AUTHORITIES`. |
| `src/features/publicUtilityOutageCorrelation/privacy.js` | PII detection & redaction (`Aadhaar`, `PAN`, `phone`, `email`, `UPI`, `consumer/meter ID`, `house/flat address`, `OTP/password/biometric`), plain-text sanitization, and URL safety via `src/utils/safeContent.js` and `hasForbiddenOutagePII`. |
| `src/features/publicUtilityOutageCorrelation/storage.js` | Consent-gated `localStorage` persistence (off by default, schema-versioned, redacted before write, instant wipe on revoke/clear, corrupt JSON recovery). |
| `src/features/publicUtilityOutageCorrelation/engine.js` | Pure deterministic correlation engine: freshness checks (>90 days), data-quality assessment, cascading dependency detection, conflicting ETA detection, authority matrix resolution, checklist builder, redacted summary generator, data-health summary, and local correction staging. |
| `src/features/publicUtilityOutageCorrelation/DashboardPanels.jsx` | Accessible React panels with point-of-use `ProvenanceBlock`, `QualityBadge`, `TierBadge`, and repo-standard `LoadingState`/`EmptyState`/`ErrorState` panels. |
| `src/features/publicUtilityOutageCorrelation/OutageCorrelationDashboard.jsx` | Main workspace container using `StandardPageHeader`, skip link, keyboard arrow-key tab navigation, offline listener, consent toggle, and async retry handling. |
| `src/features/publicUtilityOutageCorrelation/workspace.css` | Responsive, mobile/desktop, high-contrast, focus-visible, and print-friendly scoped styles. |

---

## Data Flow

```mermaid
flowchart LR
  Catalog["catalog.js\n(Official Sources + Synthetic Scenarios)"] --> Engine["engine.js\n(Freshness, Quality Flags, Correlation)"]
  UserInput["Resident Inputs\n(Jurisdiction, Utilities, Triage, Filters)"] --> Privacy["privacy.js\n(Sanitize, Detect & Redact PII, safeHttpUrl)"]
  Privacy --> Engine
  Engine --> UI["OutageCorrelationDashboard\n& DashboardPanels"]
  UI -->|Opt-in consent only| Storage["storage.js\n(Redacted localStorage v1)"]
  UI -->|Local export only| Export["Clipboard / .txt Brief / .json Corrections"]
```

- **Zero outbound network calls** for drafts, checklists, or correction reports.
- **Zero file uploads**.
- **Synthetic scenario disclosure:** All rows inside `SYNTHETIC_INCIDENT_CLUSTERS` are marked `Synthetic Scenario` in both data and UI. They are not live government outage feeds.

---

## Source Maintenance & Freshness Rules
- **Freshness SLA:** `GUIDE_META.maxSourceAgeDays = 90`.
  - `current`: Valid HTTPS URL, `availability === 'available'`, and `lastVerifiedDate` within 90 days.
  - `outdated`: `lastVerifiedDate` missing, unparseable, or older than 90 days (e.g., `src-up-uppcl`, `src-up-jalnigam`).
  - `incomplete`: `availability === 'incomplete'` or missing/invalid HTTPS URL (e.g., `src-up-district`), or missing ETA on an incident row.
  - `unavailable`: `availability === 'unavailable'` (e.g., `src-ka-bbmp`, `src-unindexed-fallback`).
  - `conflicting`: Two or more departments inside the same correlation cluster publish contradictory ETAs or status notices.
- **How to update a source entry:**
  1. Confirm the official domain (`.gov.in`, `.nic.in`, or official authorized DISCOM/CGD/water board portal).
  2. Update `sourceUrl`, `lastVerifiedDate` (ISO `YYYY-MM-DD`), `ruleVersion`, `availability`, and `verificationNotes` in `catalog.js`.
  3. Re-run the unit, UI, SSR, lint, security-lint, and build checks.

---

## Privacy & Sensitive Data Protection
- Personal identifiers (`Aadhaar`, `PAN`, `phone`, `email`, `UPI`, `consumer/meter/account ID`, `exact house/flat/plot numbers`, `OTP/password/biometric keywords`) are flagged inline and **automatically redacted** from previews, exports, and saved drafts.
- Local browser persistence (`chs_utility_outage_correlation_v1`) defaults to **OFF**. Turning consent off or clicking **Clear Saved Data** erases the key immediately.
- External links pass through `safeHttpUrl` (`src/utils/safeContent.js`), blocking `javascript:`, `data:`, and credential-bearing URLs.
- Dynamic text renders strictly as React children (no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `document.write`).

---

## Correction Reporting Workflow
Residents can report outdated links, superseded rule versions, wrong authority/tier mappings, conflicting notices, or missing jurisdictions from the **Report Correction** tab:
1. Input is validated locally (requires source ID, valid category, optional HTTPS URL, ≥15 characters explanation, and zero PII).
2. Staged drafts remain **local only** (`status: 'local_draft_only'`).
3. Residents can download the JSON array to attach to a repository issue or pull request for maintainer verification.

---

## Verification & Rollback
Run:
```bash
npx vitest run src/features/publicUtilityOutageCorrelation/ src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/publicUtilityOutageCorrelation src/learn/routes/public-utility-outage-correlation-dashboard.js
npm run build
```

**Rollback:** Delete `src/learn/routes/public-utility-outage-correlation-dashboard.js`, `src/features/publicUtilityOutageCorrelation/`, and `docs/public-utility-outage-correlation-dashboard.md`. No shared files require reverting.
