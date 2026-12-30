# District Child Nutrition Centre Coverage, Growth Monitoring and Referral Follow-Up Dashboard

- **Issue:** `#5797` (`[NSOC26][level3][feature]`)
- **Auto-discovered route:** `/learn/district-child-nutrition-dashboard`
  - Route registry: [`src/learn/routes/district-child-nutrition-dashboard.js`](../src/learn/routes/district-child-nutrition-dashboard.js) (auto-loaded by `src/learn/LearnRoutes.jsx`; zero edits to `App.jsx` or shared registries).

## Scope & Boundaries

This module is a **citizen-facing transparency and navigation aid only**. Civic Help Setu does **not**:
- operate Anganwadi Centres, Nutrition Rehabilitation Centres (NRCs), or government portals,
- provide clinical growth diagnosis, SAM/MAM classification, or medical advice,
- connect live to Poshan Tracker, RCH registers, or hospital bed inventories,
- approve applications, verify individual citizen/child records, or replace an official authority, or
- submit official grievances or store beneficiary personal information on any server.

Urgent child or maternal health red flags direct residents immediately to official 24x7 services (`108`, `112`, `1098`, `181`, `14416`).

### Relationship to Existing Anganwadi Modules

- `#4288` (`/learn/anganwadi-supply-monitor`): supplementary nutrition supply schedules and delivery monitoring.
- `#6937` (`/learn/anganwadi-infrastructure-nutrition-gap-mapping`): physical centre infrastructure gap mapping (buildings, water, toilets, accessibility).
- `#7331` (`/learn/anganwadi-service-access-nutrition-grievance-guide`): individual household entitlement access and THR/HCM grievance preparation.
- `#5797` (`/learn/district-child-nutrition-dashboard`): **district centre coverage transparency, authority-isolated growth-monitoring schedules, notice version provenance/comparison, referral follow-up workflow with draft recovery, and role-aware public-information review with duplicate detection.**

## Architecture

```text
src/learn/routes/district-child-nutrition-dashboard.js
  -> src/features/districtChildNutritionDashboard/DistrictChildNutritionDashboard.jsx
       ├── privacy.js                  (official .gov.in/.nic.in URL guard, forbidden-key & non-echoing PII/clinical scanner, GPS rounding, CSV formula guard)
       ├── schema.js                   (structured validators, ISO date/freshness checks, workflow & submission validation)
       ├── catalog.js                  (official national references + clearly labeled illustrative district snapshots, multi-version notices, audit events, glossary)
       ├── translations.js             (bilingual EN / HI plain-language UI copy with honest English-source notice)
       ├── engine.js                   (authority-boundary filter, search/facet/sort/pagination, non-estimated summaries, notice diff, brief & safe exports)
       ├── reviewEngine.js             (client-side role permissions, deterministic Jaccard + notice-code duplicate detection, transition audit events)
       ├── storage.js                  (consent-gated localStorage `chs_district_child_nutrition_v1`, memory fallback, interrupted-session draft recovery)
       ├── dashboard.css               (scoped `.dcn-*` responsive, high-contrast, compact/low-bandwidth, and print styles)
       ├── DashboardPanels.jsx         (Overview, Centre Index, 5-step Follow-Up Wizard)
       └── AdminAndProvenancePanels.jsx (Notice Version Comparison, Auditable Event History, Role-Aware Review Queue)
```

Shared repository utilities reused:
- `src/components/common/StandardPageHeader.jsx`
- `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState`)
- `src/components/common/StaleDataNotice.jsx`
- `src/services/asyncRetryPolicyService.js` (`executeWithRetry`, `sanitizeErrorMessage`)
- `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`)

## Data Ownership, Update Cadence & Maintenance Responsibilities

| Responsibility | Owner | Cadence | Rule |
| --- | --- | --- | --- |
| National statutory references (`official_reference`) | Civic Help Setu Public Health & Nutrition Maintainers | Quarterly | Link only to HTTPS `.gov.in` / `.nic.in` sources; record `publicationDate` and `lastVerifiedAt`. |
| District/municipal illustrative snapshots (`illustrative_demo`) | Module maintainers / contributors | Monthly audit (180-day staleness threshold) | Clearly labeled as demo snapshots; never present as live government feeds. |
| Superseded & withdrawn notices | Maintainers via review workflow | Upon official circular release | Retain older versions with `supersededById` or `withdrawnReason` for audit transparency. |
| Missing/unpublished fields | Automated schema check | Continuous | Store as `null` and display **"Unavailable in public source"** — never estimate or treat as zero. |
| Local citizen drafts | Resident's own browser only | Session-only by default | Zero bytes written to `localStorage` without explicit opt-in; wipeable via **Clear Local Data**. |

## Privacy-by-Design Guarantees

- Zero real citizen personal data, child records, phone numbers, emails, credentials, or sensitive identifiers in fixtures or logs.
- Free-text inputs run a non-echoing scanner blocking Aadhaar, PAN, phone, email, IFSC, bank account, ration/RCH/Poshan IDs, child/minor/mother name cues, DOB, OTP/password/tokens, clinical measurements (weight/height/MUAC/z-score), embedded `data:` URIs, and precise GPS (rounded to ~1 km).
- CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, tab, CR).
- External links must pass `https://` + `.gov.in`/`.nic.in` checks and render with `rel="noopener noreferrer"`.

## Manual QA Checklist

- [ ] **Mobile layout (~375px):** No horizontal overflow; filter grids, stepper, tables (scrollable wrapper), and >=44px tap targets work cleanly.
- [ ] **Keyboard-only navigation:** Tab/Shift+Tab reaches all controls; `ArrowLeft`/`ArrowRight`/`Home`/`End` moves between dashboard tabs; `:focus-visible` outlines remain clearly visible.
- [ ] **Screen-reader labels:** Single `<h1>`, landmarks, explicit `<label htmlFor>`, `aria-live="polite"` announcements, `role="alert"` warnings, and companion data table alongside visual bars.
- [ ] **External-link safety:** Every official link opens in a new tab with `rel="noopener noreferrer"` and uses HTTPS `.gov.in`/`.nic.in`.
- [ ] **Source freshness & missing data:** Records older than 180 days display stale warnings; conflicting notices show Source A vs. Source B; missing fields render "Unavailable in public source".
- [ ] **Print & download views:** Print preview hides toolbars/tabs/forms and displays disclaimer + citations; CSV/JSON download cleanly without sensitive data.
- [ ] **Draft recovery & privacy:** Default session writes zero bytes to `localStorage`; opt-in save prompts resume banner on reload; Clear Local Data wipes storage.

## Automated Verification Commands

```bash
npx vitest run src/features/districtChildNutritionDashboard src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtChildNutritionDashboard src/learn/routes/district-child-nutrition-dashboard.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtChildNutritionDashboard src/learn/routes/district-child-nutrition-dashboard.js
npm run build
```
