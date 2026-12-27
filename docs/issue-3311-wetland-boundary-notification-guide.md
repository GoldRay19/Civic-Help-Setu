# Wetland Boundary Notification and Citizen Objection Preparation Guide (`#3311`)

- **Issue**: `#3311` — `[NSOC26][level2][feature] Wetland Boundary Notification and Citizen Objection Preparation Guide`
- **Route**: `/learn/wetland-boundary-notification-guide`
- **Route Module**: `src/learn/routes/wetland-boundary-notification-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/components/wetlands/*`, or `src/locales/*`)
- **Feature Directory**: `src/features/wetlandBoundaryGuide/`

## Acceptance Criteria Mapping

1. **Official Wetland Inventory, Notification & Competent Authority Records (`catalog.js`, `guideEngine.js`, `WetlandBoundaryGuide.jsx`)**:
   - Links to verified HTTPS official portals including MoEF&CC Wetlands of India (`indianwetlands.in`), Wetlands (Conservation and Management) Rules, 2017 (`G.S.R. 1203(E)` on `moef.gov.in` / `egazette.gov.in`), SAC-ISRO VEDAS NWIA Atlas (`vedas.sac.gov.in`), State Wetland Authorities (`swak.kerala.gov.in`, `tnswa.tn.gov.in`, `swa.delhi.gov.in`, `epco.mp.gov.in`, `upwetlands.in`, `wildlife.odisha.gov.in`), PARIVESH (`parivesh.nic.in`), NGT (`greentribunal.gov.in`), CPGRAMS (`pgportal.gov.in`), and RTI Online (`rtionline.gov.in`).
   - Evaluates verification freshness (`fresh` ≤90d, `aging` 91–180d, `stale` >180d) and strictly separates **Verified Official Records** (`isIllustrativeDemo: false`) from **Illustrative Workflow Demos** (`isIllustrativeDemo: true`).

2. **Mapped Indication vs Legally Notified Boundary (`catalog.js`, `guideEngine.js`, `WetlandBoundaryGuide.jsx`)**:
   - Contrasts 5 stages across a structured reference table and interactive Boundary Status & Map Scale Uncertainty Checker: **NWIA/VEDAS Satellite Atlas Indication** (typically 1:50,000; 0.5 mm line = 25 m on the ground), **Rule 7(1)-(2) Pre-Notification Brief Document**, **Rule 7(3) Draft Gazette Notification (60-day objection window)**, **Rule 7(4) Final Notified Boundary**, and **Unverified Citizen Overlay**.
   - Explains Rule 3 statutory exclusions (river channels, paddy fields, constructed drinking/irrigation/aquaculture/salt tanks, Forest/Wildlife/CRZ overlaps) and Rule 4(2)(vi) 50 m Mean High Flood Level setback.

3. **Structured Objection Checklist With Document/Source References (`catalog.js`, `guideEngine.js`, `storage.js`)**:
   - 12-item checklist grouped into 5 operational stages (`Inventory & Status Screening`, `Brief Document & Map Metadata`, `Cadastral & 50m HFL Verification`, `Activity & Permission Cross-Check`, `Representation Filing & Record Trail`), each carrying a formal document reference and verified HTTPS source link.
   - Local-only persistence via `localStorage` only after explicit user interaction, plus CWE-1236-safe CSV catalog export and `.txt` representation brief export.

4. **No Inference of Illegality From Map Overlays or Unverified Citizen Reports (`privacy.js`, `guideEngine.js`, `WetlandBoundaryGuide.jsx`)**:
   - Persistent non-illegality and non-determination guardrail banner plus live emergency/spill helpline callout (`112`, `1077`, `1070`, SPCB/CPCB).
   - `evaluateBoundaryRecord` always outputs `canInferIllegality: false`.
   - `scanUnsafeClaims` and `scanSensitiveInput` reject both PII and illegality assertions inferred from map overlays, satellite atlases, or unverified citizen reports before generating a representation brief.

## Verification

```bash
npx vitest run src/features/wetlandBoundaryGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/wetlandBoundaryGuide/ src/learn/routes/wetland-boundary-notification-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/wetlandBoundaryGuide/ src/learn/routes/wetland-boundary-notification-guide.js
npm run contracts:check
npm run build
```
