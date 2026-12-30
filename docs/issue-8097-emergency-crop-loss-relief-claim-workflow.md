# Emergency Crop Loss Assessment & Farmer Relief Claim Preparation Workflow (`#8097`)

## Overview

A standalone, state-aware civic preparation guide auto-discovered via `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/emergency-crop-loss-relief-claim-workflow`
- **Route definition:** [`src/learn/routes/emergency-crop-loss-relief-claim-workflow.js`](../src/learn/routes/emergency-crop-loss-relief-claim-workflow.js)

Zero pre-existing files were modified (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, and existing crop-loss/disaster-relief tools remain untouched).

## Scope & Guardrails

- Clearly distinguishes **Crop Insurance (PMFBY / RWBCIS / State Insurance)**, **Government Disaster Relief (SDRF / NDRF Input Subsidy)**, and **Other Schemes & Complementary Support** (e.g., Bihar BSRSY, Jharkhand JRFRY, Gujarat Krishi Relief Packages, wildlife damage ex-gratia, PM-KISAN, KCC restructuring, NALSA).
- Links only to allowlisted official HTTPS portals, forms/guidance pages, authorities, and grievance/appeal channels (KRPH `14447`, DGRC, SGRC, Revenue/Collector appellate route, IRDAI Bima Bharosa, CPGRAMS, RTI Online, NALSA).
- Provides a **safety-first evidence checklist** that never encourages unsafe site visits and pairs risky items with remote/dry-vantage/official-inspection alternatives.
- Displays **publication/edition dates** (explicitly `null` / unpinned where not confirmed on the primary circular), **last-verified dates**, **freshness statuses**, **known rule conflicts** (legacy 48-hr vs 72-hr PMFBY guideline; July 11, 2023 MHA SDRF/PMFBY adjustment removal), and **state-specific variations** across 14 states plus an explicit `OTHER` fallback.
- **Does NOT promise eligibility, approval, or compensation outcomes**, does not accept file uploads, and does not submit claims or verify live status.

## Files Added

- `src/learn/routes/emergency-crop-loss-relief-claim-workflow.js`
- `src/features/emergencyCropLossReliefWorkflow/schema.js`
- `src/features/emergencyCropLossReliefWorkflow/privacy.js`
- `src/features/emergencyCropLossReliefWorkflow/sources.js`
- `src/features/emergencyCropLossReliefWorkflow/workflowEngine.js`
- `src/features/emergencyCropLossReliefWorkflow/storage.js`
- `src/features/emergencyCropLossReliefWorkflow/WorkflowPanels.jsx`
- `src/features/emergencyCropLossReliefWorkflow/EmergencyCropLossReliefWorkflow.jsx`
- `src/features/emergencyCropLossReliefWorkflow/workspace.css`
- `src/features/emergencyCropLossReliefWorkflow/workflowAndPrivacy.test.js`
- `src/features/emergencyCropLossReliefWorkflow/EmergencyCropLossReliefWorkflow.test.jsx`
- `src/features/emergencyCropLossReliefWorkflow/EmergencyCropLossReliefWorkflow.ssr.test.jsx`
- `docs/issue-8097-emergency-crop-loss-relief-claim-workflow.md`

## Privacy & Security

- Memory-only by default (`consentToStoreLocally: false`). Optional explicit opt-in stores only allowlisted non-sensitive fields under `chs_emergency_crop_loss_8097_v1` (never reference hints, draft text, Aadhaar/PAN, phone, bank/KCC, OTPs, or exact GPS).
- Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`).
- Enforces `ALLOWED_OFFICIAL_HOSTS` HTTPS-only validation; unconfirmed state portals (e.g., MP) render `sourceUrl: null` with status `unavailable`.
- Neutralizes CSV spreadsheet formulas (`escapeCsvCell()`, CWE-1236) and strips sensitive patterns from local correction drafts.

## Verification Commands

```bash
npx vitest run src/features/emergencyCropLossReliefWorkflow src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyCropLossReliefWorkflow src/learn/routes/emergency-crop-loss-relief-claim-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyCropLossReliefWorkflow src/learn/routes/emergency-crop-loss-relief-claim-workflow.js
npm run build
```

## Source Maintenance Policy

1. Re-verify official HTTPS endpoints and primary circular dates against active season notifications and calamity GOs (recommended every 60–90 days for active portals, 14–30 days for district notices).
2. Preserve `publicationDate: null` when an exact circular date is not confirmed.
3. Add new hosts to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after confirming official ownership.
4. Re-run the verification commands above after any catalog or engine update.
