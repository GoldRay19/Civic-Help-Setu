# Public Event Permission and Temporary Traffic Diversion Information Hub (#6959)

Route: `/learn/public-event-permission-traffic-diversion-hub`

## Scope and Non-Goals

This hub is a **jurisdiction-aware civic information and navigation aid only**. It helps residents and community organisers:

- Identify likely authorities across **Central**, **State/UT**, **District**, and **Local Body** tiers.
- Understand governance differences (e.g., Police Commissionerate vs. District Magistrate / SP systems, and National Highway vs. municipal roads).
- Prepare a non-sensitive document checklist with **no file uploads**.
- Interpret common process stages and official status labels.
- Inspect official HTTPS `.gov.in` / `.nic.in` source provenance, rule versions, last-verified dates, and freshness states.
- Identify safe, lawful escalation routes and draft privacy-minimized source corrections locally.

**Explicit Non-Goals:** Civic Help Setu does **not** accept permit applications, approve road closures, verify live traffic status, provide legal determinations, guarantee outcomes, or dispatch emergency services. For immediate danger or blocked emergency lanes, call **112** (ERSS), **100** (Police), **101** (Fire), or **108** (Ambulance).

---

## Architecture and File Inventory

This feature uses the repository's zero-conflict `src/learn/routes/` auto-discovery registry so no shared routing, navigation, or locale files need to be modified.

- `src/learn/routes/public-event-permission-traffic-diversion-hub.js` — route registration.
- `src/features/publicEventTrafficDiversionHub/catalog.js` — curated jurisdiction tiers, city profiles, process stages, status explanations, checklist templates, escalation paths, and vetted official `.gov.in` / `.nic.in` sources (plus clearly labelled illustrative edge-case demos).
- `src/features/publicEventTrafficDiversionHub/schema.js` — strict validation for official HTTPS `.gov.in`/`.nic.in` URLs, ISO dates, source records, intake selections, and correction report drafts.
- `src/features/publicEventTrafficDiversionHub/privacy.js` — reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds domain-specific scrubbing for OTPs, IFSC/UPI IDs, vehicle registration numbers, permit references, and house/flat identifiers, and blocks disallowed upload keys.
- `src/features/publicEventTrafficDiversionHub/storage.js` — opt-in, schema- and rule-version-checked `localStorage` persistence under `chs:public-event-hub:v1` (non-personal dropdowns and checklist booleans only).
- `src/features/publicEventTrafficDiversionHub/engine.js` — pure domain logic for jurisdiction resolution, freshness evaluation, filtering, checklist/stage/escalation generation, and redacted correction preview generation.
- `src/features/publicEventTrafficDiversionHub/translations.js` — feature-scoped copy and fallback lookup.
- `src/features/publicEventTrafficDiversionHub/HubPanels.jsx` — accessible step panels and source provenance cards.
- `src/features/publicEventTrafficDiversionHub/PublicEventPermissionTrafficDiversionHub.jsx` — main guided workflow workspace with keyboard tab navigation and explicit loading, error, offline, empty, and validation states.
- `src/features/publicEventTrafficDiversionHub/workspace.css` — mobile/desktop responsive styles, high-contrast focus outlines, reduced-motion respect, and print rules.
- Tests: `engine.test.js`, `privacyAndSchema.test.js`, `PublicEventPermissionTrafficDiversionHub.test.jsx`, `PublicEventPermissionTrafficDiversionHub.ssr.test.jsx`.

---

## Data Flow

```mermaid
flowchart LR
  User["Resident / Organiser"] --> Intake["Step 1: Non-personal Intake"]
  Intake --> Engine["Pure Domain Engine (engine.js)"]
  Catalog["Curated Source Catalog (catalog.js)"] --> Validator["Schema & Freshness Evaluator (schema.js)"]
  Validator --> Engine
  Engine --> Authorities["Step 2: Jurisdiction Matrix"]
  Engine --> Docs["Step 3: Checklist (No Uploads)"]
  Engine --> Process["Step 4: Stages & Statuses"]
  Engine --> Sources["Step 5: Provenance & Escalation"]
  Docs -. "Opt-in only (no PII)" .-> Storage["localStorage chs:public-event-hub:v1"]
  User --> Corr["Step 6: Correction Draft Form"]
  Corr --> Privacy["Redactor & Upload Blocker (privacy.js)"]
  Privacy --> Preview["Local Copyable Plain-Text Preview"]
```

No data is transmitted to a backend API or third-party analytics service.

---

## Source Maintenance Runbook

1. **Official Hosts Only:** Every entry in `catalog.js` must pass `validateSourceRecord()` with a clean HTTPS `.gov.in` or `.nic.in` URL (no query strings, fragments, or embedded credentials).
2. **Required Provenance Fields:** Each source must record `id`, `title`, `authority`, `tier`, `geography`, `ruleVersion`, `sourceUrl`, `lastVerifiedAt` (`YYYY-MM-DD`), `maxAgeDays`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
3. **Review Cadence:**
   - Central / state / local-body policy directories: review every **90 days**.
   - Seasonal or temporary municipal circulars: review every **30 days**.
   - Event-specific traffic diversion notices: treat as **historical / outdated** after **1 day** (`maxAgeDays: 1`). Never imply a past order reflects live road status.
4. **Handling Imperfect Data:**
   - Mark disagreeing authority orders as `conflicting` with a `conflictNote`. Route/time reliance is automatically flagged as withheld.
   - Mark offline/missing circulars as `unavailable` with an `availabilityNote`. The hub hides broken links and directs users to the issuing desk.
   - Mark records missing dates, fees, or lead times as `incomplete`.
   - When `lastVerifiedAt` exceeds `maxAgeDays`, `evaluateSourceFreshness()` automatically escalates `verified` records to `outdated`.
5. **Versioning:** Update `HUB_RULE_VERSION` whenever breaking changes affect saved intake schemas or rule interpretations. Incompatible `localStorage` drafts are rejected safely with a prompt to review fresh guidance.

---

## Privacy Model

- **Zero Server Submission & Zero Uploads:** File, photo, PDF, and ID-proof inputs are intentionally absent; `detectDisallowedUploadKeys()` blocks upload keys in code.
- **Automatic Scrubbing:** `redactSensitiveContent()` strips HTML/control chars and redacts emails, phone numbers, Aadhaar, PAN, voter/passport IDs, secrets/tokens, OTPs, IFSC/UPI identifiers, vehicle registration numbers, permit/NOC reference numbers, and flat/house identifiers.
- **URL Safety:** `cleanShareableUrl()` drops query strings and fragments and blocks unsafe schemes.
- **Opt-In Device Storage:** Browser storage is never written automatically. Users must click **Save selections on this device**, and can delete stored data at any time via **Clear saved copy**.

---

## Correction Reporting Workflow

1. Navigate to **6. Report Correction**.
2. Select the issue category, jurisdiction tier, affected geography, optional clean HTTPS `.gov.in`/`.nic.in` URL, and a factual summary.
3. Click **Generate Redacted Draft Preview** to validate inputs and inspect scrubbed output locally.
4. Copy the redacted text and submit it through repository issue/PR review or the relevant official portal. Maintainers verify the cited official URL before updating `catalog.js` and bumping `lastVerifiedAt` / `ruleVersion`.

---

## Verification Commands

```bash
npx vitest run src/features/publicEventTrafficDiversionHub src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicEventTrafficDiversionHub src/learn/routes/public-event-permission-traffic-diversion-hub.js
npm run lint:security
npm run build
```
