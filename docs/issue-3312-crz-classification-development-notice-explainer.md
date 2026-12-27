# Coastal Regulation Zone Classification and Development-Notice Explainer (`#3312`)

- **Issue**: `#3312` — `[NSOC26][level2][feature] Coastal Regulation Zone Classification and Development-Notice Explainer`
- **Route**: `/learn/crz-classification-development-notice-explainer`
- **Route Module**: `src/learn/routes/crz-classification-development-notice-explainer.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*`)
- **Feature Directory**: `src/features/crzClassificationExplainer/`

## Acceptance Criteria Mapping

1. **Explain CRZ categories using current official notifications and approved maps (`catalog.js`, `explainerEngine.js`, `CrzClassificationExplainer.jsx`)**:
   - Links to verified official portals including CRZ Notification, 2019 (`G.S.R. 37(E)`), Gazette Amendment `S.O. 5495(E)` (`2022-11-24`), NCSCM CZMP repository (`czmp.ncscm.res.in`), and MoEF&CC PARIVESH (`parivesh.nic.in`).
   - Explains `CRZ-IA`, `CRZ-IB`, `CRZ-II`, `CRZ-IIIA` (50 m NDZ once 2019 CZMP is approved; >2,161/sq km density), `CRZ-IIIB` (200 m NDZ; ≤2,161/sq km density), `CRZ-IVA` (12 NM seaward), `CRZ-IVB` (tidal-influenced water bodies up to 5 ppt salinity), and `ICRZ / CVCA / Hazard Line`.
   - Includes an interactive CZMP Map Scale & 2011-vs-2019 Transition Checker explaining ground uncertainty (`1:25,000` -> `12.5 m` per `0.5 mm` ink line) and why regional sheets require `1:4,000` cadastral superimposition.

2. **Provide location-sensitive source links without making parcel-level legal determinations (`catalog.js`, `explainerEngine.js`, `privacy.js`)**:
   - Coastal State/UT and district selector across Maharashtra (MCZMA/MPCB), Kerala (KCZMA/DoECC), Tamil Nadu (TNSCZMA), Gujarat (Forests & Environment / GCZMA), Odisha (OCZMA), Karnataka (KSPCB/KSCZMA), Andhra Pradesh (APPCB/APCZMA), West Bengal (WBSCZMA), Puducherry (PCZMA), and national portal fallback for Goa/Island UTs.
   - Enforces HTTPS allowlisting on verified `.gov.in`, `.nic.in`, and `.res.in` (NCSCM) hosts and maintains a persistent non-determination guardrail stating that no survey/plot legal determination is made.

3. **Offer a public-notice response checklist and authority directory (`catalog.js`, `explainerEngine.js`, `storage.js`, `CrzClassificationExplainer.jsx`)**:
   - Interactive 10-item public-notice response checklist grouped across 4 stages, persisted locally only after user action.
   - Privacy-safe Public-Notice Response & Clarification Brief Builder blocking PII and unsafe parcel-level legal claims, with `.txt` brief and CWE-1236-safe `.csv` export.
   - Filterable Authority Directory distinguishing **Permitted Activity** responsibility vs **Objection / Hearing / Violation Review** across MoEF&CC, SCZMAs/UTCZMAs, SPCBs/PCCs, District Collectors/DLMCs, ULBs/Gram Panchayats, NCSCM, and NGT/RTI.

4. **Clearly distinguish draft proposals, approved plans and final permissions (`catalog.js`, `explainerEngine.js`, `CrzClassificationExplainer.jsx`)**:
   - Stage comparison table and interactive Notice-Stage Decoder separating **Draft Proposal / Public Consultation Notice**, **Approved Plan (CZMP)**, **Final Permission / Prior CRZ Clearance Order**, and **Corrigendum / Superseded Notice**.
   - Strictly separates **Official Portal References** (`isIllustrativeDemo: false`) from **Illustrative Workflow Demos** (`isIllustrativeDemo: true`).

## Verification

```bash
npx vitest run src/features/crzClassificationExplainer/ src/learn/LearnRoutes.test.jsx
npm run lint
npm run lint:security
npm run contracts:check
npm run build
```
