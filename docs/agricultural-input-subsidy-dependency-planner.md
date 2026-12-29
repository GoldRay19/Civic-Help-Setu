# Agricultural Input Subsidy Application and Grievance Dependency Planner (#7490)

## Overview
An independent, responsive, WCAG-accessible civic workflow at `/learn/agricultural-input-subsidy-dependency-planner` helping farmers and citizens:
1. Configure a subsidy scenario across **6 tracks** (`certified_seed`, `fertilizer_dbt`, `micro_irrigation`, `farm_mechanisation`, `bio_inputs_organic`, `crop_input_kit`), **6+ jurisdiction profiles** (`IN`, `MH`, `UP`, `KA`, `TN`, `OD`, `OTHER`), applicant categories (including `tenant_lessee`), and seasons.
2. Trace a **configurable dependency graph (DAG)** across Farmer Registry, Land Record linkage, e-KYC consent, Bank/NPCI DBT mapper, Crop/Soil eligibility, Portal pre-sanction token, Authorised Dealer PoS invoice, Field Physical Verification, Sanction Order, PFMS scroll, and Post-Purchase Quality Gate.
3. Propagate **transitive downstream blocker impacts** (cycle-safe BFS) and automatically route the earliest active blocker to the matching **5-tier authority escalation ladder** (Local Desk → Block/Inspector → District → State Directorate/RTPS → CPGRAMS/RTI/NALSA).
4. Inspect **official source provenance, rule version, freshness, and human review state** (`verified`, `aging`, `stale`, `expired`, `missing`, `conflicting`, `unavailable`) without presenting uncertain rules or unavailable live feeds as confirmed facts.
5. Keep **unverified community reports strictly segregated** from official guidance and store user notes strictly locally on-device with automatic PII/secret redaction and zero file uploads.

## Non-Duplication & Zero-Conflict Layout
Before implementing `#7490`, existing agricultural modules were reviewed and cross-linked directly in the UI:
- `/learn/district-seed-distribution-centre-directory` — District Seed Distribution Centre Directory
- `/pm-kisan-guide` — PM-KISAN Exception Guide Workspace
- `/crop-insurance-claim` — Crop Insurance Claim Workspace
- `/crop-loss-compensation-tracker` — Multi-Agency Crop-Loss Compensation Tracker
- `/agricultural-procurement-dispute` — Agricultural Procurement Dispute Guide

This feature adds **15 standalone files** under `src/learn/routes/agricultural-input-subsidy-dependency-planner.js`, `src/features/agriculturalInputSubsidyDependencyPlanner/`, and `docs/agricultural-input-subsidy-dependency-planner.md` with **zero edits** to `src/App.jsx` or any shared registry.

## Architecture
- `src/learn/routes/agricultural-input-subsidy-dependency-planner.js`: Auto-discovered Learn route entry.
- `src/features/agriculturalInputSubsidyDependencyPlanner/schema.js`: Enums, strict calendar ISO date validation, masked reference checks, and schema validators rejecting `officiallyConfirmed: true` on local/community records.
- `src/features/agriculturalInputSubsidyDependencyPlanner/privacy.js`: Allowlisted HTTPS-only official host validation, PII/secret redaction (Aadhaar-like, PAN, email, UPI, IFSC, phone, bank/KCC, OTP/secret, exact GPS, labeled names), control-char scrubber, reference masking, and CWE-1236 CSV formula neutralization.
- `src/features/agriculturalInputSubsidyDependencyPlanner/catalog.js`: Configurable tracks, DAG dependency nodes, jurisdiction variation profiles, 5-tier authority ladder, dated official source catalog, evidence checklist, companion links, and synthetic illustrative community samples.
- `src/features/agriculturalInputSubsidyDependencyPlanner/engine.js`: Pure logic for freshness classification, review-queue summary, DAG topological resolution & blocker impact propagation, segregated official vs community filtering, redacted entry builders, and JSON/CSV/TXT exports.
- `src/features/agriculturalInputSubsidyDependencyPlanner/storage.js`: Versioned `localStorage` persistence (`chs.agricultural_input_subsidy_dependency_planner.v1`) with corrupt-JSON recovery, schema re-validation, re-redaction on load, and SSR/private-mode memory fallback.
- `src/features/agriculturalInputSubsidyDependencyPlanner/translations.js`: Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary.
- `src/features/agriculturalInputSubsidyDependencyPlanner/PlannerPanels.jsx`, `AgriculturalInputSubsidyDependencyPlanner.jsx`, and `workspace.css`: Accessible, responsive UI reusing `StandardPageHeader` and `EmptyState`.

## Freshness & Review Thresholds
Relative to reference date `2026-12-29`:
- `<= 90 days`: `verified` (confirmed-fact eligible **only** when `reviewState === 'reviewed'` and HTTPS URL passes `ALLOWED_OFFICIAL_HOSTS`)
- `91–180 days`: `aging`
- `181–365 days`: `stale`
- `> 365 days`: `expired`
- Unallowlisted/non-HTTPS/blank URL or missing verification date: `missing`
- Conflicting disclosures or future verification date: `conflicting`
- Unintegrated live feeds (district quotas, sanction queues, PFMS statuses): `unavailable`

## Explicit Limitations
- Independent citizen tool; not affiliated with any government ministry, state agriculture department, portal, or dealer.
- Does not submit live applications, file grievances, verify live quotas/sanctions, or query PFMS payment status.
- No `<input type="file">`; user notes remain strictly local with automatic redaction.

## Source Update Workflow
1. Confirm the official HTTPS URL belongs to an approved government domain in `ALLOWED_OFFICIAL_HOSTS` inside `privacy.js`.
2. Verify `effectiveDate`, `ruleVersion`, `lastVerifiedDate`, `reviewState`, and any conflicting state/central notices.
3. Update `OFFICIAL_SOURCES` in `catalog.js` and re-run all verification commands below.

## Automated Verification Commands
```bash
npx vitest run src/features/agriculturalInputSubsidyDependencyPlanner src/learn/LearnRoutes.test.jsx
npx eslint src/features/agriculturalInputSubsidyDependencyPlanner src/learn/routes/agricultural-input-subsidy-dependency-planner.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/agriculturalInputSubsidyDependencyPlanner src/learn/routes/agricultural-input-subsidy-dependency-planner.js
npm run build
```

## Manual Verification Checklist
1. Visit `/learn/agricultural-input-subsidy-dependency-planner` and verify the header, independence notice, and local-only privacy notice render cleanly.
2. Select **Other State / Union Territory** and confirm unconfirmed-rule warning appears.
3. Select **Tenant / Lessee / Sharecropper** and confirm conflicting-rule warning appears.
4. Select **Micro-Irrigation (Drip / Sprinkler)**, set a Purchase Date earlier than Application Date, and confirm the pre-sanction purchase warning appears.
5. Mark **Land Record / RoR / Lease Linkage** as **Blocked / stalled** and confirm downstream steps show blocked status and grievance routing jumps to **Tier 1**.
6. Switch to **Fertiliser DBT** and confirm the PoS company-reimbursement explanation renders (not farmer bank credit).
7. Navigate tabs with `ArrowRight` / `ArrowLeft` / `Home` / `End` keys to confirm WAI-ARIA keyboard support.
8. On **Official Sources**, filter by `conflicting`, `stale`, `missing`, and `unavailable`; confirm community reports never appear.
9. On **Community Reports (Unverified)**, submit a note containing a phone number (e.g. `9876543210`) and confirm `[REDACTED-PHONE]`, `UNVERIFIED COMMUNITY REPORT`, and `Officially confirmed: No`.
10. On **Checklist & Local Log**, add a masked entry with an Aadhaar-like number, verify redaction, export JSON/CSV/TXT, and test **Clear all local data**.
11. Toggle **हिन्दी** and **Print-compact view**, and verify responsive layout at ~375px width.
