# Government Office Accessibility Accommodation Request and Visit Readiness Coordinator (#5507)

## Route and Conflict-Free Integration

- **Learn Route**: `/learn/office-accessibility-visit-coordinator`
- **Auto-discovered Route File**: `src/learn/routes/office-accessibility-visit-coordinator.js`
- **Feature Directory**: `src/features/officeAccessibilityVisitCoordinator/`

This feature registers exclusively through `src/learn/routes/` (auto-discovered by `src/learn/LearnRoutes.jsx`), leaving shared shell and routing files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, `src/locales/*.json`, `api/[...path].js`, and `.gravitas/contract.json`) untouched to avoid merge conflicts.

## Scope & Safeguards

1. **Public Facility Access Catalogue (`catalog.js`, `coordinatorEngine.js`)**:
   - Tracks verified public status across all seven core visit dimensions: **ramps**, **lifts**, **accessible toilets**, **counters**, **interpreters**, **seating**, and **appointment procedures**.
   - Surfaces **source**, **verification date**, **freshness** (`current`, `stale` > 180 days, or `unverified`), and **correction workflow** status on every facility record.
   - Explicitly separates **legally required accommodations** (RPwD Act 2016 sections 2(y), 23, 40, 42, 45 and Harmonised Guidelines) from **voluntarily reported amenities** (shaded benches, drinking water kiosks, convenience extras).
   - Never infers accessibility from photographs: photograph-only records (`evidenceType: 'photograph_only'` or `inferredFromPhoto: true`) or records missing an HTTPS source URL / calendar-valid verification date always resolve to `unknown` (`Unknown / not verified`).

2. **Accommodation Needs Without Diagnosis (`privacy.js`, `coordinatorEngine.js`)**:
   - Citizens select practical visit barriers and accommodations without entering any medical diagnosis, disability certificate, or UDID number.
   - `inspectPrivacyAndDiagnosisRisks` and `redactPrivateAndStaffDetails` flag and scrub medical diagnoses, PII (phone, email, Aadhaar, PAN, UDID, credentials), and **individual staff or visitor names**.

3. **Visit Checklist & Neutral Advance Request (`coordinatorEngine.js`, `OfficeAccessibilityCoordinator.jsx`)**:
   - Generates tailored readiness checklists covering partially accessible buildings, temporary lift outages (with ground-floor alternative alerts), appointment-only counters (slot & companion entry rules), spoken/sign-language assistance, and unverified records.
   - Generates a neutral, diagnosis-free advance request addressed strictly to the generic office facilitation/accessibility helpdesk, available in both **standard** and **plain language** modes.

4. **Accessibility & Feedback Workflow (`OfficeAccessibilityCoordinator.jsx`, `coordinator.css`, `storage.js`)**:
   - Supports screen-reader landmarks, live regions (`aria-live="polite"`), full keyboard tablist navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), visible `:focus-visible` outlines, a dedicated **High Contrast** toggle, and a **Plain Language** toggle.
   - Provides a facility feedback and correction workflow (`submitFacilityCorrection` -> `transitionCorrectionWorkflow`) that blocks staff/visitor names and PII, holds photograph-only submissions as unverified, and never auto-verifies public facility data without an official HTTPS source.
   - Persists local preferences only with explicit user consent (`civicbridge_office_accessibility_coordinator_v1`).

## Verification

```bash
npx vitest run src/features/officeAccessibilityVisitCoordinator src/learn/LearnRoutes.test.jsx
npx eslint src/features/officeAccessibilityVisitCoordinator src/learn/routes/office-accessibility-visit-coordinator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/officeAccessibilityVisitCoordinator src/learn/routes/office-accessibility-visit-coordinator.js
npm run build
```
