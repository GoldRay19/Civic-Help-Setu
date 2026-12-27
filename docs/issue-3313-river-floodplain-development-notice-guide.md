# River Floodplain Development Notice and Public-Objection Preparation Guide (`#3313`)

- **Issue**: `#3313` — `[NSOC26][level2][feature] River Floodplain Development Notice and Public-Objection Preparation Guide`
- **Route**: `/learn/river-floodplain-development-notice-guide`
- **Route Module**: `src/learn/routes/river-floodplain-development-notice-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*`)
- **Feature Directory**: `src/features/riverFloodplainNoticeGuide/`

## Acceptance Criteria Mapping

1. **Official Floodplain/Zoning Notifications & Consultation Records (`catalog.js`, `RiverFloodplainNoticeGuide.jsx`)**:
   - Links to verified HTTPS `.gov.in` / `.nic.in` authority portals including Ministry of Jal Shakti (DoWR, RD & GR), Central Water Commission (CWC), NDMA / SACHET, MoHUA & TCPO, Delhi Development Authority (MPD-2041 Board of Enquiry archive), MoEF&CC PARIVESH, National Green Tribunal, and State Water Resources / Bhulekh / Bhunaksha portals.
   - Tracks consultation timelines (draft notices, deadline extensions, hearing venue updates, and published hearing minutes) with source verification dates (`fresh` ≤90d, `aging` 91–180d, `stale` >180d).
   - Strictly separates **Verified Official Portal References** (`isIllustrativeDemo: false`) from **Illustrative Workflow Demos** (`isIllustrativeDemo: true`).

2. **Map Scale, Survey Date & Uncertainty Limitations (`catalog.js`, `guideEngine.js`, `RiverFloodplainNoticeGuide.jsx`)**:
   - Explains ground width represented by 0.5 mm–1.0 mm boundary lines across `1:50,000`, `1:25,000`, `1:10,000`, `1:4,000`, and `1:1,000` sheets.
   - Documents survey-age, river channel migration, MSL/GTS elevation datum, CRS/projection mismatch, unreflected embankments/drains, and hydrological return-period limitations.
   - Provides an interactive cartographic uncertainty checker that reports ground-resolution and survey-currency limits without predicting flood risk or claiming legal status.

3. **Objection Evidence Checklist & Hearing Preparation Notes (`catalog.js`, `guideEngine.js`, `privacy.js`, `storage.js`)**:
   - Interactive 10-item checklist across 5 categories (Official Notice & Gazette, Revenue/Cadastral Records, Map Scale & Datum Notes, Ground Topography/Works, Prior Sanctions & Submission Receipt) saved locally in `localStorage` only after user action.
   - Step-by-step hearing preparation notes and a privacy-safe Representation & Hearing Brief builder with printable/downloadable `.txt` and CWE-1236-safe `.csv` export.

4. **No Unsafe Flood Predictions or Unconfirmed Legal Claims (`privacy.js`, `guideEngine.js`, `RiverFloodplainNoticeGuide.jsx`)**:
   - Persistent emergency alert callout (`112`, `1077`, `1070`, NDMA SACHET) and non-determination guardrail banner stating that draft proposals are not final legal restrictions and the tool never predicts flood depth or structural safety.
   - Automated input validation blocks personal data (PII), unsafe flood-immunity predictions, and unconfirmed legal determinations from representation drafts.

## Verification

```bash
npx vitest run src/features/riverFloodplainNoticeGuide/ src/learn/LearnRoutes.test.jsx
npm run lint
npm run lint:security
npm run contracts:check
npm run build
```
